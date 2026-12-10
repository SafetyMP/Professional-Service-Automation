import { describe, expect, it } from "vitest";
import {
  computeProgressBillAmount,
  progressBillingPosition,
  contractLineDescription,
  resolveContractInvoiceAmount,
} from "@/lib/billing/contract-billing";
import {
  countsAsUnbilledWip,
  invoiceLedgerTotals,
  milestoneStatusAfter,
  sourceStatusesFor,
  sumCommittedInvoiceSubtotals,
  sumRealizedInvoiceSubtotals,
  timeExpenseBillingStatus,
  transitionSource,
} from "@/lib/billing/realization";

describe("invoice ledger partition", () => {
  it("moves a draft from reserved to realized while preserving the committed total", () => {
    const prior = { status: "PAID", subtotal: 12.34 } as const;
    expect(invoiceLedgerTotals([prior, { status: "DRAFT", subtotal: 56.78 }])).toEqual({
      committed: 69.12, realized: 12.34, reserved: 56.78,
    });
    expect(invoiceLedgerTotals([prior, { status: "SENT", subtotal: 56.78 }])).toEqual({
      committed: 69.12, realized: 69.12, reserved: 0,
    });
  });
});

describe("computeProgressBillAmount", () => {
  it("rounds cumulative earned cents before deducting earlier invoices", () => {
    expect(computeProgressBillAmount(2.01, 0, 50)).toBe(1.01);
    expect(computeProgressBillAmount(2.01, 1.01, 50)).toBe(0);
    expect(computeProgressBillAmount(2.01, -0.01, 50)).toBe(1.02);
    expect(computeProgressBillAmount(4.02, 0, 24.999)).toBe(1);
    expect(computeProgressBillAmount(4.02, 0, 25.001)).toBe(1.01);
    expect(computeProgressBillAmount(100, 0, 1e-7)).toBe(0);
    for (const percentComplete of [-1, 101, NaN, Infinity]) {
      expect(() => resolveContractInvoiceAmount({
        contractAmount: 100, invoicedTotal: 0, percentComplete, amount: 10,
      })).toThrow("Percent complete must be between 0 and 100");
    }
  });

  it("bills incremental progress on a fixed fee", () => {
    expect(computeProgressBillAmount(100000, 0, 25)).toBe(25000);
    expect(computeProgressBillAmount(100000, 25000, 50)).toBe(25000);
    expect(computeProgressBillAmount(100000, 50000, 50)).toBe(0);
  });
});

describe("accepted work versus invoice commitments", () => {
  it("distinguishes cleared headroom from an exact balance and a shortfall", () => {
    expect(progressBillingPosition(60000, 24000, 50)).toEqual({ accepted: 30000, available: 6000, overcommitted: 0 });
    expect(progressBillingPosition(60000, 24000, 40)).toEqual({ accepted: 24000, available: 0, overcommitted: 0 });
    expect(progressBillingPosition(60000, 24000, 35)).toEqual({ accepted: 21000, available: 0, overcommitted: 3000 });
  });
  it("rejects a new progress draft with a reconcilable discrepancy, without automatically reversing existing invoices", () => {
    expect(() => resolveContractInvoiceAmount({ contractAmount: 60000, invoicedTotal: 24000, percentComplete: 35 }))
      .toThrow(/exceed accepted progress.*3000/i);
    expect(resolveContractInvoiceAmount({ contractAmount: 60000, invoicedTotal: 24000, percentComplete: 40 })).toBe(0);
  });
});

describe("resolveContractInvoiceAmount", () => {
  it("uses explicit amount when provided", () => {
    expect(
      resolveContractInvoiceAmount({
        contractAmount: 50000,
        invoicedTotal: 10000,
        amount: 5000,
      }),
    ).toBe(5000);
  });

  it("defaults retainer to contract amount", () => {
    expect(
      resolveContractInvoiceAmount({
        contractAmount: 12000,
        invoicedTotal: 0,
        defaultAmount: 12000,
      }),
    ).toBe(12000);
  });

  it("rejects amounts over remaining contract balance", () => {
    expect(() =>
      resolveContractInvoiceAmount({
        contractAmount: 50000,
        invoicedTotal: 48000,
        amount: 5000,
      }),
    ).toThrow(/remaining contract balance/i);
  });
});

describe("invoice realization", () => {
  it("does not realize WIP on a draft and restores UNBILLED when the draft is voided", () => {
    const draftedTime = transitionSource("draft", "DRAFT", {
      kind: "time",
      billingStatus: "UNBILLED",
    });
    const draftedExpense = transitionSource("draft", "DRAFT", {
      kind: "expense",
      billingStatus: "UNBILLED",
    });
    const draftedMilestone = transitionSource("draft", "DRAFT", {
      kind: "milestone",
      status: "READY",
    });

    expect(timeExpenseBillingStatus(draftedTime)).toBe("UNBILLED");
    expect(timeExpenseBillingStatus(draftedExpense)).toBe("UNBILLED");
    expect(milestoneStatusAfter(draftedMilestone)).toBe("READY");
    expect(countsAsUnbilledWip(draftedTime)).toBe(true);
    expect(countsAsUnbilledWip(draftedExpense)).toBe(true);
    expect(countsAsUnbilledWip(draftedMilestone)).toBe(true);
    expect(sourceStatusesFor("draft", "DRAFT")).toEqual({
      time: "UNBILLED",
      expense: "UNBILLED",
      milestone: "READY",
    });

    const issuedTime = transitionSource("issue", "DRAFT", draftedTime);
    const issuedMilestone = transitionSource("issue", "DRAFT", draftedMilestone);
    expect(timeExpenseBillingStatus(issuedTime)).toBe("INVOICED");
    expect(milestoneStatusAfter(issuedMilestone)).toBe("INVOICED");
    expect(countsAsUnbilledWip(issuedTime)).toBe(false);
    expect(sourceStatusesFor("issue", "DRAFT")).toEqual({
      time: "INVOICED",
      expense: "INVOICED",
      milestone: "INVOICED",
    });

    const restoredTime = transitionSource("void", "DRAFT", issuedTime);
    const restoredExpense = transitionSource("void", "DRAFT", {
      kind: "expense",
      billingStatus: "INVOICED",
    });
    const restoredMilestone = transitionSource("void", "DRAFT", issuedMilestone);
    expect(timeExpenseBillingStatus(restoredTime)).toBe("UNBILLED");
    expect(timeExpenseBillingStatus(restoredExpense)).toBe("UNBILLED");
    expect(milestoneStatusAfter(restoredMilestone)).toBe("READY");
    expect(countsAsUnbilledWip(restoredTime)).toBe(true);
    expect(sourceStatusesFor("void", "DRAFT")).toEqual({
      time: "UNBILLED",
      expense: "UNBILLED",
      milestone: "READY",
    });

    expect(() => transitionSource("void", "SENT", draftedTime)).toThrow(
      /only draft invoices can be voided/i,
    );
    expect(() => transitionSource("void", "PAID", draftedTime)).toThrow(
      /only draft invoices can be voided/i,
    );
    expect(() => sourceStatusesFor("void", "SENT")).toThrow(/only draft invoices can be voided/i);
    expect(() => transitionSource("issue", "PAID", draftedTime)).toThrow(
      /only draft invoices can be issued/i,
    );

    expect(
      sumRealizedInvoiceSubtotals([
        { status: "DRAFT", subtotal: 4000 },
        { status: "SENT", subtotal: 1500 },
        { status: "PAID", subtotal: 500 },
      ]),
    ).toBe(2000);
    expect(
      sumCommittedInvoiceSubtotals([
        { status: "DRAFT", subtotal: 4000 },
        { status: "SENT", subtotal: 1500 },
      ]),
    ).toBe(5500);
  });
});

describe("contractLineDescription", () => {
  it("labels retainer and fixed-fee lines", () => {
    expect(contractLineDescription("RETAINER", "Security Audit")).toBe(
      "Retainer — Security Audit",
    );
    expect(contractLineDescription("FIXED_FEE", "ERP Integration", 25)).toBe(
      "Fixed fee — ERP Integration (25% complete)",
    );
  });
});
