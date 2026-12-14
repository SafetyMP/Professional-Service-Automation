# Review corrected sign-offs across a register

[Try the public queue](https://safetymp.github.io/Professional-Service-Automation/?order=WD-14) · [Example input](../../src/app/case/queue/register.json) · [Review code](../../lib/billing/review-register.ts) · [Tests](../../tests/review-register.test.ts)

The project accountant needs to know which invoices and open drafts depend on a changed client sign-off. Select **Inspect the register** from [Friday close](https://safetymp.github.io/Professional-Service-Automation/) to check the original requests. The tabs list orders by exposure. **Back to plan** restores the amounts you chose. The proposal never replaces the records you are checking. The public browser exercise uses only synthetic records. Switching orders resets a simulation. **Download review** keeps both the received order and your preview, including the IDs of any drafts you removed.

## Try three decisions

| Order | What to try | Expected result |
| --- | --- | --- |
| WD-14 | Compare 50% with 35% on $60,000 | $28,000 committed moves from $2,000 available to $7,000 above acceptance. Voiding D-042 leaves $1,000 over. Voiding both drafts leaves $3,000 available. |
| RD-07 | Compare the issued invoice with the smaller sign-off | $16,000 issued against $14,400 accepted. Finance must reconcile the $1,600 excess even without open drafts. |
| LS-22 | Switch between two 60% sign-offs | The dollar amount still fits. D-246 refers to the superseded record and its owner should check the revision. |

A prior sign-off comparison holds the invoice register fixed. It does not reconstruct the precise moment each invoice was issued. The [technical appendix](../README.md#technical-appendix) separately traces a single draft with an incorrect purchase order.

## Does the credit actually cover the correction?

[Open RD-07](https://safetymp.github.io/Professional-Service-Automation/?order=RD-07) or choose **RD-07 Credit note**. Finance needs to answer the client about invoice I-105. Keep the latest sign-off selected and compare these independent versions of a credit file.

| File | Posted | Pending | Net issued | Excess over $14,400 |
| --- | ---: | ---: | ---: | ---: |
| No credit | $0 | $0 | $16,000 | $1,600 |
| Pending $1,600 | $0 | $1,600 | $16,000 | $1,600 |
| Posted $600 | $600 | $1,000 | $15,400 | $1,000 |
| Posted $1,600 | $1,600 | $0 | $14,400 | $0 |

In the split example, confirm posting P-8 against the source register. CN-9 still needs a posting record. Subtracting both credits would hide a $1,000 discrepancy. These are alternate snapshots of the order. Never concatenate them. **Download register** saves just the selected example for local replay. **Download review** keeps the received order alongside the result you previewed.

[Microsoft Dynamics 365 Project Operations](https://learn.microsoft.com/en-us/dynamics365/project-operations/proforma-invoicing/revise-project-invoices) creates a draft when revising a confirmed invoice. This exercise addresses a different point in the handoff. A project accountant can compare a corrected sign-off with an exported register and identify a credit that still needs posting evidence. The queue neither creates corrections nor establishes payment, customer receipt or cash refunds. No external accounting system was connected.

## Run locally

Use Node 22 and npm 10. From the repository root run these commands once for the synthetic example.

```sh
npm ci
npm run --silent review:register -- src/app/case/queue/register.json
# After saving the synthetic RD-07 register in Downloads
npm run --silent review:register -- "$HOME/Downloads/RD-07-register.json"
```

Supply another UTF-8 JSON file in place of the sample path. Run the tool locally with a single organization's complete, de-identified export. It reads one regular file up to 1 MiB and prints JSON to standard output. The result retains document references, owner labels, amounts and history. Protect it as you would the input. Keep both outside version control. The command makes no provider calls, requires no credentials and changes no invoices.

| Field | Input contract |
| --- | --- |
| Root | `currency` must be `USD`. Supply 1–100 `orders`. |
| Order | Unique `id`, positive `contractCents`, plus `revisions`, `issued` and `drafts`. IDs use uppercase ASCII letters, digits and internal or trailing hyphens, up to 40 characters. |
| Revisions | 1–100 entries, oldest first. Unique `id` per order. The first `replaces` is null. Each later record must name its immediate predecessor. `recordedAt` strictly increases in UTC to the second, e.g. `2026-07-31T10:00:00Z`. `acceptedBps` is cumulative from 0 through 10,000, so 3,500 means 35%. |
| Issued | Up to 1,000 invoices with `id` and `amountCents`. Include each sent or paid invoice once at its original gross pre-tax subtotal. A pre-netted invoice would deduct the credit twice. |
| Credits | Optional `credits` array on an order. Include up to 1,000 distinct notes, once per note at its current status. Supply `id`, `invoiceId`, positive `amountCents` and `status` equal to `pending` or `posted`. Only posted notes require and allow a `postingId`. Posting references follow the ID format and must be unique across the register. |
| Drafts | Up to 1,000 open reservations with `id`, `amountCents`, `owner` and the `revision` used to draft. Use owner labels of 1–60 letters, digits, spaces, dots, underscores or hyphens. |

Use plain integer literals for basis points and cents. Each amount is 1–999,999,999,999 cents. Document IDs must be unique across the whole batch. Use positive pre-tax subtotals. A credit can reference only an issued invoice on the same order. Posted and pending credits combined must fit that invoice, even if other invoices have unused balances. Consolidate source histories to a single status per note. A duplicate ID or posting reference rejects the entire register. The check cannot detect two distinct IDs and posting references for the same economic event. Omit cancelled notes. Refunds, credit reversals, mixed currencies, shared posting IDs, multi-invoice credits and reassignment between orders are outside this model. Omit already voided drafts. Unknown fields, duplicate members, broken chains and invalid references reject the whole import with a nonzero exit code. Validation cannot detect an omitted invoice or establish the authenticity or completeness of a source.

For example, the split file adds the following array under `credits` in RD-07.

```json
[
  { "id": "CN-8", "invoiceId": "I-105", "amountCents": 60000, "status": "posted", "postingId": "P-8" },
  { "id": "CN-9", "invoiceId": "I-105", "amountCents": 100000, "status": "pending" }
]
```

## Read the output

`issuedCents` preserves gross issued value. `netIssuedCents` subtracts `postedCreditCents` only. `pendingCreditCents` remains visible for follow-up and never frees capacity. `invoiceBalances` breaks the amounts down by invoice. The queue adds every open reservation to net issued cents before comparing the total with the selected sign-off. The reason describes exposure to this sign-off. Even a within-limit order may have pending work.

Each order keeps its revision history and reports signed, issued, reserved and committed cents, available capacity and excess. Larger excesses sort first, followed by the count of superseded references, then order ID. The `reason` field distinguishes `issued-excess`, `commitment-excess`, `revision-review` and `within-limit`. An overcommitted order flags all remaining drafts for review. It makes no assumption about which manager should give up capacity. Where amounts fit, only superseded draft references require follow-up. The same [review function](../../lib/billing/review-register.ts) runs in the browser and command line.

## Compare with existing methods

The [single-draft model](../../src/app/case/selection.ts) already computes the right available amount for the documents it receives. Removing its $6,000 draft after the correction leaves $3,000 available. Adding a second $4,000 draft changes the result to a $1,000 excess. The [existing billing calculation](../../lib/billing/contract-billing.ts) agrees when it receives the full commitment.

Run `npm test -- tests/review-register.test.ts` to compare three acceptance levels and four combinations of reservations. All 12 monetary results agree with the existing calculation and an independent worksheet-style calculation summing each draft once. The six cases without D-043 also check the existing case model. The additional value is tracing multiple draft owners and distinguishing obsolete references from a dollar shortfall. [Lean](../../formal/README.md#corrected-acceptance) covers the remaining-balance relation.

[Odoo](https://www.odoo.com/documentation/master/applications/services/project/project_management/project_milestones.html) ties delivered quantities to reached milestones. [Dynamics 365 Project Operations](https://learn.microsoft.com/en-us/dynamics365/project-operations/pro/proforma-invoicing/manage-nte-status-validations-sales) documents a limit reevaluation for eligible unbilled actuals that excludes those already on draft invoices. These are different workflows. Neither product was executed here. For an adoption test, give the same unseen corrections and complete registers to an accountant using a workbook with protected formulas and one using this queue. Compare missed excesses, needless holds, wrong owners, reconciliation time and setup effort. No human time savings have been established.

## Rebuild the public exercise

The local app exposes the [rebilling planner](rebilling.md) at `/case/plan`, the queue at `/case/queue` and the original exercise at `/case`. The standalone site opens the planner and uses the same queue for order links. Fetch the preserved standalone case once if the object is absent in a shallow checkout.

```sh
git fetch --depth=1 origin af2b34b387f0bc602408ce8b250b8fe006234d26
npm ci
npm run build:demo
npx playwright install chromium
node --import tsx scripts/check-demo.ts
```

Open `out/index.html` or serve the generated folder locally. The [build script](../../scripts/build-demo.ts) includes only the planner and queue bundle, static case, notices and licenses. The generated `friday.html` adds a return link above the earlier standalone file. The entry point forwards old case parameters and fragments, including `?progress=50&treatment=issue&trial=voided#technical/selected`. The Pages branch publishes the contents of `out/` separately from the application branch.
