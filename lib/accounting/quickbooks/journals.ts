import { invoiceJournalPostings, providerAmount } from "@/lib/billing/journal-postings";
import type { ChartOfAccounts } from "@/lib/settings/accounting";
import type { JournalInvoice } from "@/lib/billing/accounting-export";

type QuickBooksJournalLine = {
  DetailType: "JournalEntryLineDetail";
  Amount: number;
  Description: string;
  JournalEntryLineDetail: {
    PostingType: "Debit" | "Credit";
    AccountRef: { value: string; name?: string };
  };
};

export type QuickBooksJournalEntry = {
  DocNumber: string;
  TxnDate: string;
  PrivateNote: string;
  Line: QuickBooksJournalLine[];
};

function formatTxnDate(date: Date): string {
  return date.toISOString().slice(0, 10);
}

export function invoiceToQuickBooksJournalEntry(
  invoice: JournalInvoice,
  accounts: ChartOfAccounts,
): QuickBooksJournalEntry {
  const lines: QuickBooksJournalLine[] = invoiceJournalPostings(invoice, accounts).map(posting => ({
    DetailType: "JournalEntryLineDetail",
    Amount: providerAmount(posting.amount),
    Description: posting.description,
    JournalEntryLineDetail: {
      PostingType: posting.side,
      AccountRef: { value: posting.code?.trim() || posting.account, name: posting.account },
    },
  }));

  return {
    DocNumber: invoice.invoiceNumber,
    TxnDate: formatTxnDate(invoice.issueDate),
    PrivateNote: `PSA invoice ${invoice.invoiceNumber}`,
    Line: lines,
  };
}
