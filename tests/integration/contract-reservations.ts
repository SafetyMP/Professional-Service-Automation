import assert from "node:assert/strict";
import { randomUUID } from "node:crypto";
import { setTimeout as delay } from "node:timers/promises";
import { Client } from "pg";
import { generateDraftInvoice } from "@/lib/billing/service";
import { prisma } from "@/lib/db/prisma";
import { withOrgContext } from "@/lib/tenancy/with-org-context";

async function waitForWriters(gate: Client, expected: number) {
  const deadline = Date.now() + 3500;
  while (true) {
    await gate.query("SELECT pg_stat_clear_snapshot()");
    const { rows } = await gate.query(`
      WITH RECURSIVE blocked(pid) AS (
        SELECT pg_backend_pid()
        UNION
        SELECT a.pid FROM pg_stat_activity a JOIN blocked b ON b.pid = ANY(pg_blocking_pids(a.pid))
      ) SELECT count(*) - 1 AS waiters FROM blocked
    `);
    if (Number(rows[0].waiters) === expected) return;
    assert(Date.now() < deadline, `Expected ${expected} blocked invoice writers`);
    await delay(20);
  }
}

async function checkConcurrentReservations() {
  const org = randomUUID();
  const email = `reservation-${org}@example.test`;
  const { project, user } = await withOrgContext(org, async (tx) => {
    await tx.organization.create({ data: { id: org, slug: org, name: "Reservation fixture" } });
    await tx.$executeRaw`SELECT set_config('app.login_email', ${email}, true)`;
    const user = await tx.user.create({ data: { email, name: "Test", passwordHash: "unused" } });
    const client = await tx.client.create({ data: { organizationId: org, name: "Test" } });
    const project = await tx.project.create({
      data: { organizationId: org, clientId: client.id, name: "Test", billingModel: "FIXED_FEE", contractAmount: 100 },
    });
    return { project, user };
  });

  const gate = new Client({ connectionString: process.env.DATABASE_URL });
  await gate.connect();
  try {
    await gate.query("BEGIN");
    await gate.query("SELECT set_config('app.current_org_id', $1, true)", [org]);
    // Hold the shared invoice counter. Without the fix both writers can read
    // zero committed value, then queue on this counter and post $75 apiece.
    await gate.query('SELECT id FROM "Organization" WHERE id = $1 FOR UPDATE', [org]);
    const submit = () => generateDraftInvoice(org, user.id, { projectId: project.id, amount: 75 });
    const outcomes = Promise.allSettled([submit(), submit()]);
    try {
      await waitForWriters(gate, 2);
    } finally {
      await gate.query("ROLLBACK");
    }
    const results = await outcomes;
    assert.equal(results.filter(r => r.status === "fulfilled").length, 1);
    const rejected = results.find(r => r.status === "rejected");
    assert(rejected?.status === "rejected" && rejected.reason instanceof Error);
    assert.match(rejected.reason.message, /remaining contract balance/);

    await generateDraftInvoice(org, user.id, { projectId: project.id, percentComplete: 100 });
    const rows = await withOrgContext(org, tx => tx.invoice.findMany({
      where: { organizationId: org, projectId: project.id }, orderBy: { invoiceNumber: "asc" },
    }));
    assert.deepEqual(rows.map(row => row.subtotal.toFixed(2)), ["75.00", "25.00"]);

    await withOrgContext(org, tx => tx.project.update({
      where: { id: project.id }, data: { billingModel: "TIME_AND_MATERIALS" },
    }));
    await gate.query("BEGIN");
    await gate.query("SELECT set_config('app.current_org_id', $1, true)", [org]);
    // Dispatch sees the old model until this transaction commits. The writer
    // must recheck the new model before it can insert any time-based invoice.
    await gate.query('UPDATE "Project" SET "billingModel" = $1 WHERE id = $2', ["FIXED_FEE", project.id]);
    const stale = Promise.allSettled([generateDraftInvoice(org, user.id, {
      projectId: project.id, startDate: new Date("2026-01-01"), endDate: new Date("2026-01-31"),
    })]);
    try {
      await waitForWriters(gate, 1);
    } finally {
      await gate.query("COMMIT");
    }
    const [dispatch] = await stale;
    assert(dispatch.status === "rejected" && dispatch.reason instanceof Error);
    assert.match(dispatch.reason.message, /Project billing model changed/);
    assert.equal(await withOrgContext(org, tx => tx.invoice.count({ where: { projectId: project.id } })), 2);

    // $256.03 at 50% earns $128.015, rounded to $128.02. Earlier drafts
    // have already reserved $100.00 under this same project lock.
    await withOrgContext(org, tx => tx.project.update({
      where: { id: project.id }, data: { contractAmount: 256.03 },
    }));
    await generateDraftInvoice(org, user.id, { projectId: project.id, percentComplete: 50 });
    const progress = await withOrgContext(org, tx => tx.invoice.findFirstOrThrow({
      where: { projectId: project.id }, orderBy: { invoiceNumber: "desc" }, include: { lines: true },
    }));
    assert.equal(progress.subtotal.toFixed(2), "28.02");
    assert.equal(progress.lines[0].amount.toFixed(2), "28.02");
    await assert.rejects(generateDraftInvoice(org, user.id, { projectId: project.id, percentComplete: 50 }), /No billable/);
  } finally {
    await gate.end();
    await withOrgContext(org, async tx => {
      await tx.invoice.deleteMany({ where: { projectId: project.id } });
      await tx.project.delete({ where: { id: project.id } });
      await tx.organization.delete({ where: { id: org } });
      await tx.$executeRaw`SELECT set_config('app.login_email', ${email}, true)`;
      await tx.user.delete({ where: { id: user.id } });
    });
  }
}

checkConcurrentReservations()
  .then(() => console.log("Concurrent drafts stayed within the contract ceiling"))
  .catch(error => { console.error(error); process.exitCode = 1; })
  .finally(() => prisma.$disconnect());
