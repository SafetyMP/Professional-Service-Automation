import { Decimal } from "@prisma/client/runtime/client";
import { describe, expect, it } from "vitest";
import { prepareInvoicePosting } from "@/lib/billing/posting";

describe("invoice posting", () => {
  it("preserves the sum of individually posted fractional-cent charges", () => {
    const items = [1, 2].map((id) => ({
      id, amount: new Decimal("0.5").mul("0.01"),
    }));
    const { lines, subtotal } = prepareInvoicePosting(items);
    expect(lines.map(({ id, amount }) => [id, amount.toString()])).toEqual([[1, "0.01"], [2, "0.01"]]);
    expect(subtotal.toString()).toBe("0.02");
  });
});
