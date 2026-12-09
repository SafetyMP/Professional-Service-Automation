import { invoiceJournalPostings, providerAmount, type JournalInvoice } from "@/lib/billing/service";
import type { ChartOfAccounts } from "@/lib/settings/accounting";

export type XeroManualJournalLine = {
  Description: string;
  LineAmount: number;
  AccountCode: string;
};

export type XeroManualJournal = {
  Narration: string;
  Date: string;
  Status: "DRAFT" | "POSTED";
  JournalLines: XeroManualJournalLine[];
};

function formatXeroApiDate(date: Date): string {
  return date.toISOString().slice(0, 10);
}

export function invoiceToXeroManualJournal(
  invoice: JournalInvoice,
  accounts: ChartOfAccounts,
  status: "DRAFT" | "POSTED" = "POSTED",
): XeroManualJournal {
  const lines = invoiceJournalPostings(invoice, accounts).map(posting => ({
    Description: posting.description,
    LineAmount: providerAmount(posting.amount) * (posting.side === "Debit" ? 1 : -1),
    AccountCode: posting.code?.trim() || posting.account,
  }));

  return {
    Narration: invoice.invoiceNumber,
    Date: formatXeroApiDate(invoice.issueDate),
    Status: status,
    JournalLines: lines,
  };
}
