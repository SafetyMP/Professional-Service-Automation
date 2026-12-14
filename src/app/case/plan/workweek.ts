import { progressBillingPosition } from "@/lib/billing/contract-billing";
import {
  countsAsUnbilledWip, invoiceLedgerTotals, transitionSource,
  type BillableSource, type InvoiceLifecycleStatus,
} from "@/lib/billing/realization";
import { approvedHours, utilizationPercent } from "@/lib/resources/utilization";

export type Arrangement = "hourly" | "fixed";
type Invoice = { status: InvoiceLifecycleStatus; subtotal: number };
type Week = {
  time: "SUBMITTED" | "APPROVED" | "REJECTED";
  source: BillableSource;
  acceptance: number;
  invoice: Invoice | null;
  released: boolean;
};

export function startWeek(): Week {
  return {
    time: "SUBMITTED", source: { kind: "time", billingStatus: "UNBILLED" },
    acceptance: 80, invoice: null, released: false,
  };
}

const prior: Invoice = { status: "SENT", subtotal: 3600 };
const capacity = 40;
export function weekTotals(mode: Arrangement, week: Week) {
  const { source, time, acceptance, invoice } = week;
  const hours = approvedHours([
    { userId: "lee", status: "APPROVED", hours: 24 },
    { userId: "lee", status: time, hours: 8 },
  ], "lee");
  const utilization = utilizationPercent(hours, capacity);
  const ledger = invoiceLedgerTotals(invoice ? [prior, invoice] : [prior]);
  // This fixture has one in-range billable line with an agreed $150 rate.
  // An attached draft makes that line unavailable even though it is still WIP.
  const wip = time === "APPROVED" && countsAsUnbilledWip(source) ? 8 * 150 : 0;
  const position = mode === "fixed" ? progressBillingPosition(6000, ledger.committed, acceptance) : null;
  const available = position?.available ?? (invoice ? 0 : wip);
  return { hours, utilization, ledger, wip, position, available };
}

export type Action = "approve" | "reject" | "draft" | "issue" | "paid" | "void" | { acceptance: number };

export function advanceWeek(mode: Arrangement, week: Week, action: Action): Week {
  const { invoice, source } = week;
  if (typeof action === "object") {
    const { acceptance } = action;
    return mode === "fixed" && Number.isInteger(acceptance) && acceptance >= 0 && acceptance <= 100
      ? { ...week, acceptance } : week;
  }
  switch (action) {
    case "approve":
    case "reject":
      return mode === "hourly" && week.time === "SUBMITTED"
        ? { ...week, time: action === "approve" ? "APPROVED" : "REJECTED" } : week;
    case "draft": {
      const { available } = weekTotals(mode, week);
      if (invoice || !available) return week;
      return {
        ...week, invoice: { status: "DRAFT", subtotal: available }, released: false,
        source: mode === "hourly" ? transitionSource("draft", "DRAFT", source) : source,
      };
    }
    case "issue":
    case "void":
      if (invoice?.status !== "DRAFT") return week;
      return {
        ...week, released: action === "void",
        invoice: action === "void" ? null : { ...invoice, status: "SENT" },
        source: mode === "hourly" ? transitionSource(action, invoice.status, source) : source,
      };
    case "paid":
      return invoice?.status === "SENT" ? { ...week, invoice: { ...invoice, status: "PAID" } } : week;
  }
}
