import { spawnSync } from "node:child_process";
import { Decimal } from "@prisma/client/runtime/client";
import { prepareInvoicePosting } from "../lib/billing/posting";

// Values are ten-thousandths of a currency unit. Include every possible remainder
// from multiplying scale-two hours and rates, both signs, and the storage boundary.
const cases: number[][] = [[], [50, 50], [-50, -50], [49, 49, 49], [50, -50],
  [99_999_999_999_900], [-99_999_999_999_900]];
for (let remainder = 0; remainder < 100; remainder++) {
  cases.push([20_000 + remainder, -100 - remainder, 1_000]);
}
function asCents(value: Decimal) {
  const n = value.mul(100).toNumber();
  if (!Number.isSafeInteger(n)) throw new Error("Posting contains a fractional or unsafe cent");
  return n;
}
const traces = cases.map((rawTicks) => {
  const { lines, subtotal } = prepareInvoicePosting(
    rawTicks.map((ticks) => ({ amount: new Decimal(ticks).div(10_000) })),
  );
  return { rawTicks, lineCents: lines.map((line) => asCents(line.amount)), subtotalCents: asCents(subtotal) };
});
const run = spawnSync("lean", ["-DwarningAsError=true", "--run", "formal/InvoicePosting.lean"], {
  input: JSON.stringify(traces) + "\n", stdio: ["pipe", "inherit", "inherit"],
});
if (run.error) throw run.error;
process.exitCode = run.status ?? 1;
