import { describe, expect, it } from "vitest";
import { invoiceToQuickBooksJournalEntry } from "@/lib/accounting/quickbooks/journals";
import { invoiceToXeroManualJournal } from "@/lib/accounting/xero/journals";
import {
  exportInvoiceJournalCsv, exportInvoicesJournalCsv, journalDownloads, type JournalInvoice,
} from "@/lib/billing/accounting-export";
import { DEFAULT_CHART_OF_ACCOUNTS as accounts } from "@/lib/settings/accounting";

function invoice(subtotal: string, service: string, expense: string): JournalInvoice {
  return {
    invoiceNumber: "INV-42", issueDate: new Date("2026-11-01"), clientName: "Fixture",
    subtotal, lines: [{ amount: service }, { amount: expense, expenseEntryId: "receipt" }],
  };
}

describe("signed invoice journals", () => {
  it.each([
    ["5.00", "7.01", "-2.01", [5, -7.01, 2.01]],
    ["-5.00", "-7.01", "2.01", [-5, 7.01, -2.01]],
    ["0.00", "-2.01", "2.01", [0, 2.01, -2.01]],
  ] as const)("preserves signed postings for subtotal %s across CSV and provider APIs", (subtotal, service, expense, signed) => {
    const input = invoice(subtotal, service, expense);
    for (const format of ["generic", "xero", "quickbooks"] as const) {
      const rows = exportInvoiceJournalCsv(input, format, accounts).split("\n").slice(1);
      const start = format === "xero" ? 5 : 3;
      expect(rows.map(row => {
        const [debit, credit] = row.split(",").slice(start, start + 2);
        expect(debit && credit).toBe("");
        expect(Math.min(Number(debit), Number(credit))).toBeGreaterThanOrEqual(0);
        return Number(debit) - Number(credit);
      })).toEqual(signed);
    }
    expect(invoiceToXeroManualJournal(input, accounts).JournalLines.map(line => line.LineAmount)).toEqual(signed);
    const qb = invoiceToQuickBooksJournalEntry(input, accounts);
    expect(qb.Line.map(line => {
      expect(line.Amount).toBeGreaterThanOrEqual(0);
      return line.JournalEntryLineDetail.PostingType === "Debit" ? line.Amount : -line.Amount;
    })).toEqual(signed);
  });

  it("adds repeated posted cents exactly before generating JSON numbers", () => {
    const input = invoice("0.30", "0.10", "0.00");
    input.lines.push({ amount: "0.20" });
    const qb = invoiceToQuickBooksJournalEntry(input, accounts);
    expect(qb.Line.map(line => line.Amount)).toEqual([0.3, 0.3]);
  });

  it("withholds mismatched historical journals from every single and batch export", () => {
    const bad = invoice("0.01", "0.01", "0.01");
    const good = invoice("5.00", "3.00", "2.00");
    for (const format of ["generic", "xero", "quickbooks"] as const) {
      expect(() => exportInvoiceJournalCsv(bad, format)).toThrow(/Reconcile INV-42/);
      expect(() => exportInvoicesJournalCsv([good, bad], format)).toThrow(/Reconcile INV-42/);
    }
    expect(() => invoiceToXeroManualJournal(bad, accounts)).toThrow(/Reconcile INV-42/);
    expect(() => invoiceToQuickBooksJournalEntry(bad, accounts)).toThrow(/Reconcile INV-42/);
    expect(journalDownloads([good, bad], accounts)).toMatchObject({
      journalCsv: null, xeroCsv: null, quickBooksCsv: null, error: expect.stringContaining("INV-42"),
    });
  });
});
