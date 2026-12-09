import { Decimal } from "@prisma/client/runtime/client";
import type { ChartOfAccounts } from "@/lib/settings/accounting";
import { journalSides } from "./journal-sides.generated";

export type JournalInvoice = {
  invoiceNumber: string;
  issueDate: Date;
  clientName: string;
  subtotal: { toString(): string };
  lines: Array<{
    amount: { toString(): string };
    timeEntryId?: string | null;
    expenseEntryId?: string | null;
    milestoneId?: string | null;
  }>;
};

const zero = BigInt(0);

export class JournalReconciliationError extends Error {}

function postedCents(value: { toString(): string }): bigint {
  const decimal = new Decimal(value.toString());
  if (!decimal.isFinite() || decimal.decimalPlaces() > 2) {
    throw new JournalReconciliationError("Journal amounts must be posted in whole cents.");
  }
  return BigInt(decimal.toFixed(2).replace(".", ""));
}

function revenueCents(lines: JournalInvoice["lines"]) {
  let service = zero;
  let expense = zero;
  for (const line of lines) {
    const amount = postedCents(line.amount);
    if (line.expenseEntryId) expense += amount;
    else service += amount;
  }
  return { service, expense };
}

function magnitude(cents: bigint): string {
  const digits = (cents < zero ? -cents : cents).toString().padStart(3, "0");
  return digits.slice(0, -2) + "." + digits.slice(-2);
}

/** The provider APIs require JSON numbers and the CSV exporters use exact decimal text. */
export function providerAmount(amount: string): number {
  const number = Number(amount);
  if (!Number.isFinite(number) || !new Decimal(number.toString()).eq(amount)) {
    throw new JournalReconciliationError("Journal amount exceeds the accounting provider's numeric precision.");
  }
  return number;
}

export function splitInvoiceRevenue(lines: JournalInvoice["lines"]) {
  const { service, expense } = revenueCents(lines);
  return {
    timeRevenue: providerAmount(magnitude(service)) * (service < zero ? -1 : 1),
    expenseRevenue: providerAmount(magnitude(expense)) * (expense < zero ? -1 : 1),
  };
}

export function invoiceJournalPostings(invoice: JournalInvoice, accounts: ChartOfAccounts) {
  const header = postedCents(invoice.subtotal);
  const { service, expense } = revenueCents(invoice.lines);
  if (header !== service + expense) {
    throw new JournalReconciliationError(
      `Reconcile ${invoice.invoiceNumber} before export. Its posted lines do not sum to its subtotal.`,
    );
  }

  const rows = [
    {
      role: "receivable", cents: header,
      account: accounts.arAccountName, code: accounts.arAccountCode,
      description: `${invoice.clientName} receivable`,
    },
    {
      role: "service", cents: service,
      account: accounts.serviceRevenueAccount, code: accounts.serviceRevenueAccountCode,
      description: "Professional services",
    },
    {
      role: "expense", cents: expense,
      account: accounts.expenseRevenueAccount, code: accounts.expenseRevenueAccountCode,
      description: "Reimbursable expenses",
    },
  ] as const;
  return rows.filter(row => row.role === "receivable" || row.cents !== zero).map(row => ({
    role: row.role,
    side: journalSides[row.role][row.cents < zero ? "negative" : "positive"],
    amount: magnitude(row.cents),
    account: row.account,
    code: row.code,
    description: row.description,
  }));
}
