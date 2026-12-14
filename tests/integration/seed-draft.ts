import assert from "node:assert/strict";
import { prisma } from "@/lib/db/prisma";
import { withOrgContext } from "@/lib/tenancy/with-org-context";

// Run immediately after creating the disposable demo organization.
async function checkDraft() {
  const org = await prisma.$transaction(async (tx) => {
    await tx.$executeRaw`SELECT set_config('app.login_org_slug', 'demo-firm', true)`;
    return tx.organization.findUniqueOrThrow({ where: { slug: "demo-firm" } });
  });
  await withOrgContext(org.id, async (tx) => {
    const draft = await tx.invoice.findFirstOrThrow({
      where: { organizationId: org.id, invoiceNumber: "INV-00001" },
      include: { project: true, lines: { include: { timeEntry: true } } },
    });
    assert.equal(draft.status, "DRAFT");
    assert.equal(draft.project.name, "Digital Transformation");
    assert.equal(draft.clientId, draft.project.clientId);
    assert.equal(draft.project.billRateOverride?.toNumber(), 150);
    assert.equal(draft.lines.length, 5);
    for (const line of draft.lines) {
      const entry = line.timeEntry;
      assert(entry);
      assert.equal(entry.projectId, draft.projectId);
      assert.equal(entry.status, "APPROVED");
      assert.equal(entry.billingStatus, "UNBILLED");
      assert(entry.billable);
      assert(line.quantity.eq(entry.hours));
      assert(line.unitRate.eq(150));
      assert(line.amount.eq(entry.hours.mul(line.unitRate)));
    }
    assert.equal(draft.subtotal.toNumber(), 3000);
    assert.equal(draft.lines.reduce((sum, line) => sum + line.amount.toNumber(), 0), 3000);
  });
}

checkDraft()
  .then(() => console.log("Draft holds only the project's approved, unbilled time at the agreed rate"))
  .catch(error => { console.error(error); process.exitCode = 1; })
  .finally(() => prisma.$disconnect());
