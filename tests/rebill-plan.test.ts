import { describe, expect, test } from "vitest";
import { execFileSync } from "node:child_process";
import { planRebill, reviewRegister } from "@/lib/billing/review-register";
import register from "../src/app/case/queue/register.json";

const lines = (jo: number, sam: number) => [
  { id: "D-042", amountCents: jo }, { id: "D-043", amountCents: sam },
];
const plan = (jo: number, sam: number) => planRebill(register, "WD-14", "A3", lines(jo, sam));

describe("replacement plans", () => {
  test("keeps the originals intact and records exactly which owners would defer work", () => {
    const copy = structuredClone(register);
    const split = planRebill(register, "WD-14", "A3", lines(180000, 120000).reverse());
    expect(split).toMatchObject({
      original: { reservedCents: 1000000, supersededDrafts: ["D-042", "D-043"] },
      lines: [
        { owner: "Jo Park", revision: "A1", proposedCents: 180000, deferredCents: 420000 },
        { owner: "Sam Reed", revision: "A2", proposedCents: 120000, deferredCents: 280000 },
      ],
      totalCents: 2100000, overCents: 0, unusedCents: 0, requiresConfirmation: true,
    });
    expect(register).toEqual(copy);
    expect(plan(0, 0)).toMatchObject({ unusedCents: 300000, deferredCents: 1000000 });
    expect(plan(600000, 400000)).toMatchObject({ overCents: 700000, deferredCents: 0 });
  });

  test("agrees with replacement register at the limit and on either side by one cent", () => {
    for (const delta of [-1, 0, 1]) {
      const order = register.orders[0];
      const amounts = [99999, 200001 + delta];
      const drafts = order.drafts.map((d, i) => ({ ...d, revision: "A3", amountCents: amounts[i] }));
      const [replacement] = reviewRegister({ currency: "USD", orders: [{ ...order, drafts }] });
      const check = plan(amounts[0], amounts[1]);
      expect(check.overCents).toBe(replacement.overcommittedCents);
      expect(check.unusedCents).toBe(replacement.availableCents);
      expect(check.deferredCents >= check.original.overcommittedCents).toBe(delta <= 0);
    }
  });

  test("does not assume a pending credit is posted or transfer capacity between orders", () => {
    const input = structuredClone(register);
    const note = { id: "CN-1", invoiceId: "I-105", status: "pending", amountCents: 160000 };
    Object.assign(input.orders[1], { credits: [note] });
    expect(planRebill(input, "RD-07", "B2", []).overCents).toBe(160000);
    Object.assign(note, { status: "posted", postingId: "P-1" });
    expect(planRebill(input, "RD-07", "B2", []).overCents).toBe(0);
    expect(planRebill(input, "WD-14", "A3", lines(300001, 0)).overCents).toBe(1);
    expect(planRebill(input, "LS-22", "C2", [{ id: "D-246", amountCents: 700000 }]))
      .toMatchObject({ unusedCents: 200000, original: { supersededDrafts: ["D-246"] } });
  });

  test("rejects obsolete, incomplete, duplicate, unmatched and inflated proposals", () => {
    expect(() => planRebill(register, "WD-14", "A2", lines(0, 0))).toThrow(/Sign-off/);
    expect(() => planRebill(register, "X", "A3", [])).toThrow(/Unknown/);
    const [a] = lines(0, 0);
    for (const bad of [[a], [a, a], [a, { ...a, id: "D-246" }], lines(-1, 0), lines(0, 400001), lines(0.01, 0)]) {
      expect(() => planRebill(register, "WD-14", "A3", bad)).toThrow();
    }
  });

  test("replays the same proposal on the command line", () => {
    const run = (sam: string) => execFileSync(process.execPath, ["--import", "tsx", "scripts/review-register.ts",
      "src/app/case/queue/register.json", "--plan", "WD-14", "A3", "D-042=180000", "D-043=" + sam],
    { encoding: "utf8", stdio: "pipe" });
    expect(JSON.parse(run("120000"))).toEqual({ currency: "USD", readOnly: true, proposal: plan(180000, 120000) });
    expect(() => run("120000.1")).toThrow();
  });
});
