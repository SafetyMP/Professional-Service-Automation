# Billing verification

[Documentation](../docs/README.md) · [Rebilling guide](../docs/guides/rebilling.md)

## Ledger and reservations

Finance can check how an invoice affects the register at each lifecycle status. The billing kernel reads Lean’s classification of DRAFT as reserved and SENT or PAID as realized. Lean proves that every ledger of nonnegative integer-cent subtotals partitions exactly into reserved and realized value, that issuing moves the reservation to realized value and that payment preserves that value. The application uses the generated classification in reporting and the Friday billing review. [Proof and generator](InvoiceLedger.lean) · [Billing kernel](../lib/billing/realization.ts) · [Kernel tests](../tests/contract-billing.test.ts)

The [contract reservation rule](ContractReservation.lean) checks whether the committed balance plus a draft fits the contract ceiling. The [progress calculation](ProgressBilling.lean) rounds earned value to cents for a nonnegative contract and percentage with a positive scale.

## Posting and journal balance

The [journal model](JournalBalance.lean) shows that signed debits and credits balance exactly when the receivable header equals the service and expense amounts combined.

The draft writer rounds each line to cents before summing the invoice subtotal. The CI command `npm run verify:posting` passes the actual posting adapter’s results to Lean for positive and negative inputs, every subcent remainder, and the storage boundary. Two half-cent charges post as two cents. Database isolation, existing posted records, other JavaScript currency calculations, and confirmation of actual payment require separate evidence. [Posting check](InvoicePosting.lean)

## Run the checks

With Elan installed, run `npm run verify:lean` from the repository root. CI uses the version in `lean-toolchain` to check the proofs and compare the generated runtime table byte for byte. After changing the invoice classification, run `lean --run formal/InvoiceLedger.lean --write` and review the table diff.

### Corrected acceptance

The [void residual theorem](ProgressBilling.lean) proves that after removing a selected draft, an excess remains exactly when issued amounts and all other reservations exceed accepted cents. It also relates the positive and negative differences to that remaining balance. The proof assumes nonnegative integer cents and unchanged issued invoices. The [review tests](../tests/review-register.test.ts) check actual TypeScript results, including half-cent rounding and the $1,000 residual. The proof does not validate a file, authenticate a sign-off or show that a database mutation occurred.

The `credit_residual` theorem in [ProgressBilling.lean](ProgressBilling.lean) assumes nonnegative integer cents and total posted plus pending credits bounded by gross issued value. It proves that net issued plus posted equals gross and that an excess remains exactly when gross plus drafts exceeds accepted plus posted. Pending amounts do not reduce that excess. The [register tests](../tests/review-register.test.ts) separately check per-invoice caps, duplicate references and partial postings. The model assumes the supplied posting statuses are correct.

## Replacement drafts

In [ContractReservation.lean](ContractReservation.lean), `deferral_covers_excess` proves that, with net issued unchanged and proposals no greater than existing reservations, the proposed total fits exactly when deferrals cover the original excess. The theorem `issued_excess_remains` shows why a nonnegative proposal cannot cure an issued excess. Run `npm run verify:lean` to check these statements. The [runtime tests](../tests/rebill-plan.test.ts) compare the plan against replacement registers one cent below, at and above the limit. The proofs cover integer relations. They do not establish the completeness of a register or authorize a replacement.
