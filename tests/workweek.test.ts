import { describe, expect, test } from "vitest";
import { resolveContractInvoiceAmount } from "@/lib/billing/contract-billing";
import { approvedHours as approvedByService } from "@/lib/resources/service";
import { approvedHours, utilizationPercent } from "@/lib/resources/utilization";
import { advanceWeek, startWeek, weekTotals } from "@/app/case/plan/workweek";

describe("field study workweek", () => {
  test("shares resource reporting logic for approval, capacity and rounding", () => {
    expect(approvedHours).toBe(approvedByService);
    expect(utilizationPercent(32, 0)).toBe(0);
    expect(utilizationPercent(8, 30)).toBe(27);
    expect(utilizationPercent(42, 40)).toBe(105);
    const pending = startWeek();
    expect(weekTotals("hourly", pending)).toMatchObject({ hours: 24, utilization: 60, available: 0 });
    expect(advanceWeek("hourly", pending, "draft")).toBe(pending);
    const rejected = advanceWeek("hourly", pending, "reject");
    expect(weekTotals("hourly", rejected)).toMatchObject({ hours: 24, utilization: 60, available: 0 });
    expect(advanceWeek("hourly", rejected, "draft")).toBe(rejected);
  });

  test("an attached hourly line stays in WIP until issued and cannot be drafted twice", () => {
    const approved = advanceWeek("hourly", startWeek(), "approve");
    expect(weekTotals("hourly", approved)).toMatchObject({ hours: 32, utilization: 80, available: 1200, wip: 1200 });
    const held = advanceWeek("hourly", approved, "draft");
    expect(weekTotals("hourly", held)).toMatchObject({
      available: 0, wip: 1200, ledger: { reserved: 1200, realized: 3600, committed: 4800 },
    });
    expect(advanceWeek("hourly", held, "draft")).toBe(held);
    expect(weekTotals("hourly", advanceWeek("hourly", held, "void"))).toEqual(weekTotals("hourly", approved));
    const sent = advanceWeek("hourly", held, "issue");
    expect(weekTotals("hourly", sent)).toMatchObject({
      available: 0, wip: 0, ledger: { reserved: 0, realized: 4800, committed: 4800 }, utilization: 80,
    });
    expect(advanceWeek("hourly", sent, "void")).toBe(sent);
    expect(weekTotals("hourly", advanceWeek("hourly", sent, "paid"))).toEqual(weekTotals("hourly", sent));
  });

  test("a later fixed-fee correction changes the ceiling and preserves the earlier draft", () => {
    const held = advanceWeek("fixed", startWeek(), "draft");
    const revised = advanceWeek("fixed", held, { acceptance: 70 });
    expect(weekTotals("fixed", revised)).toMatchObject({
      available: 0, ledger: { reserved: 1200, realized: 3600 },
      position: { accepted: 4200, overcommitted: 600 },
    });
    const released = advanceWeek("fixed", revised, "void");
    expect(weekTotals("fixed", released).available).toBe(600);
    const issued = advanceWeek("fixed", revised, "issue");
    expect(weekTotals("fixed", issued).position?.overcommitted).toBe(600);
    expect(advanceWeek("fixed", issued, "void")).toBe(issued);
    expect(weekTotals("fixed", advanceWeek("fixed", released, { acceptance: 50 })).position?.overcommitted).toBe(600);
  });

  test("all selectable acceptance percentages agree with the connected draft calculator", () => {
    for (let acceptance = 0; acceptance <= 100; acceptance++) {
      for (const state of [startWeek(), advanceWeek("fixed", startWeek(), "draft")]) {
        const week = advanceWeek("fixed", state, { acceptance });
        const { ledger, available, position } = weekTotals("fixed", week);
        const connected = () => resolveContractInvoiceAmount({
          contractAmount: 6000, invoicedTotal: ledger.committed, percentComplete: acceptance,
        });
        if (position?.overcommitted) expect(connected).toThrow(/commitments exceed/);
        else expect(connected()).toBe(available);
      }
    }
    const initial = startWeek();
    expect(advanceWeek("fixed", initial, { acceptance: 101 })).toBe(initial);
    expect(advanceWeek("fixed", initial, { acceptance: -1 })).toBe(initial);
  });
});
