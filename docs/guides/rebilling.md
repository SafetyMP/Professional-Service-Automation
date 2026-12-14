# Decide how much to redraft

[Friday close demo](https://safetymp.github.io/Professional-Service-Automation/) · [Guide index](../README.md)

A consulting client reduced its approval from 50% to 35% on a $60,000 contract. The new $21,000 ceiling covers $18,000 already issued and leaves $3,000. Jo and Sam each drafted against an earlier approval. Finance needs one proposal across both teams.

| Choice | New drafts | With issued invoices | Consequence |
| --- | ---: | ---: | --- |
| Keep both | $10,000 | $28,000 | $7,000 above the corrected approval |
| Defer all | $0 | $18,000 | $3,000 of possible billing left unused |
| Split $3,000 | $1,800 + $1,200 | $21,000 | Fits exactly, subject to scope confirmation |

Adjust either slider in $100 steps to explore other splits. The preset uses the two original request sizes in proportion. Your contract may call for a different allocation. Download the memo when the numbers fit. It records the proposed reductions, the original draft references and a replay command. Original drafts still reserve the full amount until Finance acts.

## Check a local file

Prepare a [USD register](exception-queue.md) with the complete history and current reservations. Keep the file and output private. With [dependencies installed](../../README.md#quick-start), first review all orders, then propose replacements for one order.

```sh
npm run --silent review:register -- src/app/case/queue/register.json
npm run --silent review:register -- src/app/case/queue/register.json --plan WD-14 A3 D-042=180000 D-043=120000
```

Substitute your file, order ID, latest approval ID and one `DRAFT=CENTS` per open draft. Zero means defer the whole request. Missing, repeated, unknown or increased amounts and stale approval IDs fail. Positive `overCents` means the plan still exceeds the sign-off. An issued excess requires reconciliation even after deferring all drafts. Only posted credits reduce the issued balance. A fit still requires checking scope, references and purchase order terms.

The tool runs locally and reads one snapshot. It cannot verify a source, detect an omitted invoice or know whether Finance has since changed a reservation. Refresh the register before acting. No funds move, and the example demonstrates no measured revenue gain.

## When is this useful?

[Odoo’s project milestones](https://github.com/odoo/odoo/blob/19.0/addons/sale_project/models/project_milestone.py) track the share of ordered quantity delivered. [ERPNext’s status updater](https://github.com/frappe/erpnext/blob/develop/erpnext/controllers/status_updater.py) checks billing against prior documents and allowances. If your existing process already prevents overbilling, test the extra work of resolving a correction across teams. This planner lets both owners see what each would defer under the same revision before editing invoices.

Use the same unseen corrected orders with a protected spreadsheet and this [planner](../../lib/billing/review-register.ts). Compare missed excesses, unnecessary deferrals, owner follow-ups and preparation time. Include register preparation. This source comparison does not measure either peer’s performance.
