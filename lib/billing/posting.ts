import { Decimal } from "@prisma/client/runtime/client";

/** The header and journal must use the same cents that appear on the invoice lines. */
export function prepareInvoicePosting<T extends { amount: Decimal }>(items: T[]) {
  const lines = items.map((item) => ({
    ...item,
    amount: item.amount.toDecimalPlaces(2, Decimal.ROUND_HALF_UP),
  }));
  const subtotal = lines.reduce((total, line) => total.add(line.amount), new Decimal(0));
  return { lines, subtotal };
}
