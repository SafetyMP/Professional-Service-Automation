# Decide how much to redraft

[Friday close demo](https://safetymp.github.io/Professional-Service-Automation/) · [Guide index](../README.md)

At 08:00 the client’s 50% approval covers $30,000 on a $60,000 contract. With $28,000 already issued or reserved, $2,000 remains. At 10:00 the client calls. Choose how Finance should respond before the automatic 11:00 billing run. Each choice replays the same correction to 35% and shows the client’s perspective. The new $21,000 ceiling covers $18,000 already issued and leaves $3,000. Jo and Sam each drafted against an earlier approval.

Try **Send both drafts**. The simulated client disputes $7,000. Remove D-042 in preview. Even after releasing $6,000, the smaller draft still puts the project $1,000 over. Remove D-043 as well to see the $3,000 of available capacity. Restore both drafts and compare replacements.

| Choice | New drafts | With issued invoices | Consequence |
| --- | ---: | ---: | --- |
| Send both drafts | $10,000 | $28,000 | $7,000 above the corrected approval |
| Hold both drafts | $0 | $18,000 | $3,000 of possible billing left unused |
| Review together | $1,800 + $1,200 | $21,000 | Fits exactly, subject to scope confirmation |

Choose **Review together** and open the **Finance memo** below the worksheet. Ask Jo and Sam about scope. In this simulation, the leads can substantiate $1,900 for the layout drawings and $1,100 for the receiving plan. The proportional split assigns Sam $100 too much despite fitting the overall limit.

Move the sliders in $100 steps or choose **Match confirmed work**. Compare holding the original drafts with previewing replacements. Holding leaves the original $10,000 reserved. A replacement would bring commitments to $21,000. In the replacement preview, try copying the old draft reference PO-418. Finance flags the mismatch and holds the handoff. Choose the signed order PO-481 to inspect what Finance would receive. The preview shows the two line items the client would see. Compare the checks in your own spreadsheet with the shared review. Original drafts stay intact throughout the simulation. A delay in billing is not a measured loss of revenue.

Use **Technical** to change the acceptance in basis points. With the proposed $3,000 split, lowering acceptance from 3,500 to 3,499 basis points leaves a $6 excess. **Restore approval and return to the plan** preserves the Finance decision. **Replay the morning** restarts the exercise.

![Friday close asks Finance whether to bill, hold or bring both teams together before invoicing.](../images/friday-close.png)

[SafetyMP · Why two project leads need one view of the client’s approval](https://github.com/SafetyMP/SafetyMP/blob/main/docs/lessons/psa.md) · [Try the posted credit case](https://safetymp.github.io/Professional-Service-Automation/?order=RD-07)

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
