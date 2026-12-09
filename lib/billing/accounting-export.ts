import { invoiceJournalPostings, JournalReconciliationError, type JournalInvoice } from "./journal-postings";
export { splitInvoiceRevenue } from "./journal-postings";
import {
  DEFAULT_CHART_OF_ACCOUNTS,
  type ChartOfAccounts,
} from "@/lib/settings/accounting";

export type { JournalInvoice } from "./journal-postings";

export type AccountingExportFormat = "generic" | "xero" | "quickbooks";

function amountColumns(posting: { side: "Debit" | "Credit"; amount: string }): string {
  return posting.side === "Debit" ? `${posting.amount},` : `,${posting.amount}`;
}

function escapeJournalField(value: string): string {
  return `"${value.replace(/"/g, '""')}"`;
}

function formatIsoDate(date: Date): string {
  return date.toISOString().slice(0, 10);
}

function formatXeroDate(date: Date): string {
  const day = String(date.getUTCDate()).padStart(2, "0");
  const month = String(date.getUTCMonth() + 1).padStart(2, "0");
  const year = date.getUTCFullYear();
  return `${day}/${month}/${year}`;
}

function formatQuickBooksDate(date: Date): string {
  const day = String(date.getUTCDate()).padStart(2, "0");
  const month = String(date.getUTCMonth() + 1).padStart(2, "0");
  const year = date.getUTCFullYear();
  return `${month}/${day}/${year}`;
}

export function invoiceToJournalRows(
  invoice: JournalInvoice,
  accounts: ChartOfAccounts = DEFAULT_CHART_OF_ACCOUNTS,
): string[] {
  const date = formatIsoDate(invoice.issueDate);
  const reference = invoice.invoiceNumber;
  return invoiceJournalPostings(invoice, accounts).map(posting => {
    const description = posting.role === "receivable" ? invoice.clientName : posting.description.toLowerCase();
    return `${date},${escapeJournalField(posting.account)},${escapeJournalField(`${reference} ${description}`)},${amountColumns(posting)},${reference}`;
  });
}

export function invoiceToJournalCsv(
  invoice: JournalInvoice,
  accounts?: ChartOfAccounts,
): string {
  const header = "Date,Account,Description,Debit,Credit,Reference";
  return [header, ...invoiceToJournalRows(invoice, accounts)].join("\n");
}

export function invoicesToJournalCsv(
  invoices: JournalInvoice[],
  accounts?: ChartOfAccounts,
): string {
  const header = "Date,Account,Description,Debit,Credit,Reference";
  const rows = invoices.flatMap((invoice) => invoiceToJournalRows(invoice, accounts));
  return [header, ...rows].join("\n");
}

export function invoiceToXeroJournalCsv(
  invoice: JournalInvoice,
  accounts?: ChartOfAccounts,
): string {
  const chart = accounts ?? DEFAULT_CHART_OF_ACCOUNTS;
  const narration = invoice.invoiceNumber;
  const date = formatXeroDate(invoice.issueDate);
  const header = "*Narration,*Date,*Description,*Account,*TaxType,Debit,Credit";
  const rows = invoiceJournalPostings(invoice, chart).map(posting =>
    `${escapeJournalField(narration)},${date},${escapeJournalField(posting.description)},${escapeJournalField(posting.account)},Tax Exempt,${amountColumns(posting)}`,
  );
  return [header, ...rows].join("\n");
}

export function invoicesToXeroJournalCsv(
  invoices: JournalInvoice[],
  accounts?: ChartOfAccounts,
): string {
  const header = "*Narration,*Date,*Description,*Account,*TaxType,Debit,Credit";
  const rows = invoices.flatMap((invoice) =>
    invoiceToXeroJournalCsv(invoice, accounts).split("\n").slice(1),
  );
  return [header, ...rows].join("\n");
}

export function invoiceToQuickBooksJournalCsv(
  invoice: JournalInvoice,
  accounts?: ChartOfAccounts,
): string {
  const chart = accounts ?? DEFAULT_CHART_OF_ACCOUNTS;
  const journalNo = invoice.invoiceNumber;
  const date = formatQuickBooksDate(invoice.issueDate);
  const header = "Journal No,Journal Date,Account Name,Debits,Credits,Description,Name";
  const rows = invoiceJournalPostings(invoice, chart).map(posting => {
    const description = posting.role === "receivable" ? `Invoice ${journalNo}` : posting.description;
    return `${journalNo},${date},${escapeJournalField(posting.account)},${amountColumns(posting)},${escapeJournalField(description)},${escapeJournalField(invoice.clientName)}`;
  });
  return [header, ...rows].join("\n");
}

export function invoicesToQuickBooksJournalCsv(
  invoices: JournalInvoice[],
  accounts?: ChartOfAccounts,
): string {
  const header = "Journal No,Journal Date,Account Name,Debits,Credits,Description,Name";
  const rows = invoices.flatMap((invoice) =>
    invoiceToQuickBooksJournalCsv(invoice, accounts).split("\n").slice(1),
  );
  return [header, ...rows].join("\n");
}

export function exportInvoicesJournalCsv(
  invoices: JournalInvoice[],
  format: AccountingExportFormat,
  accounts?: ChartOfAccounts,
): string {
  switch (format) {
    case "generic":
      return invoicesToJournalCsv(invoices, accounts);
    case "xero":
      return invoicesToXeroJournalCsv(invoices, accounts);
    case "quickbooks":
      return invoicesToQuickBooksJournalCsv(invoices, accounts);
    default: {
      const exhaustive: never = format;
      return exhaustive;
    }
  }
}

export function exportInvoiceJournalCsv(
  invoice: JournalInvoice,
  format: AccountingExportFormat,
  accounts?: ChartOfAccounts,
): string {
  switch (format) {
    case "generic":
      return invoiceToJournalCsv(invoice, accounts);
    case "xero":
      return invoiceToXeroJournalCsv(invoice, accounts);
    case "quickbooks":
      return invoiceToQuickBooksJournalCsv(invoice, accounts);
    default: {
      const exhaustive: never = format;
      return exhaustive;
    }
  }
}

/** Keep invoice details accessible when historical posted lines require reconciliation. */
export function journalDownloads(invoices: JournalInvoice[], accounts: ChartOfAccounts) {
  try {
    return {
      journalCsv: exportInvoicesJournalCsv(invoices, "generic", accounts),
      xeroCsv: exportInvoicesJournalCsv(invoices, "xero", accounts),
      quickBooksCsv: exportInvoicesJournalCsv(invoices, "quickbooks", accounts),
      error: null,
    };
  } catch (err) {
    if (!(err instanceof JournalReconciliationError)) throw err;
    return { journalCsv: null, xeroCsv: null, quickBooksCsv: null, error: err.message };
  }
}
