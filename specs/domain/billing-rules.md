# Billing Rules

### Accepted progress versus committed billing

Progress billing compares cumulative accepted cents with the sum of issued and reserved invoice subtotals. Exactly committed work leaves no available amount and no discrepancy. When commitments exceed corrected acceptance, draft generation reports the dollar shortfall rather than treating it as an ordinary zero; it never reverses or issues an existing invoice. The case uses the same cent calculation to show the discrepancy and its next owner.


## Invoice generation

### Time & Materials (default)

- Source time entries: `status = APPROVED`, `billingStatus = UNBILLED`, `billable = true`
- Source expense entries: `status = APPROVED`, `billingStatus = UNBILLED`, `billable = true`
- Filter both by project and date range (`entryDate` / `expenseDate`)
- Time line amount = `hours × unitRate` (rate precedence below)
- Expense line amount = face value (`quantity = 1`, `unitRate = amount`)
- Invoice requires at least one billable time or expense line in range
- Skip entries already linked to an invoice line (a draft holds them)
- A draft invoice does not consume WIP: source entries stay `billingStatus = UNBILLED`
- When the invoice is issued (`SENT` or `PAID`), set source entry `billingStatus = INVOICED`
- Returning an invoice to `DRAFT` sets those source entries back to `UNBILLED`

### Fixed Fee

- Project `billingModel = FIXED_FEE` with optional `contractAmount` (total contract value)
- Invoice by dollar amount or `% complete` (progress billing)
- The [Lean earnings model](../../formal/ProgressBilling.lean) computes earned cents using the supplied decimal percentage. Half a cent rounds up before the writer deducts the signed committed register. Actual progress still requires project evidence.
- Progress amount = `contractAmount × percentComplete / 100 − already committed`
- Committed amount is issued invoices plus open drafts. Drafts hold capacity and do not count as realized revenue
- Single invoice line; does not mark time/expense entries as invoiced
- Every draft writer locks the project and rechecks the billing model selected at dispatch. Fixed-fee and retainer reservations read the register at PostgreSQL read-committed isolation after acquiring the lock. Competing drafts on the same project read each committed reservation before checking their own amount. For a positive contract ceiling, the writer checks the Lean-generated integer-cent predicate against the exact database register.
- Lean proves that a reservation fits precisely when its amount is within the remaining balance and that two positive drafts cannot each take the entire remaining balance. PostgreSQL provides serialization and the regression exercises the production writer. The proof assumes the supplied ceiling and register. It does not price work, certify progress, or govern later changes to the contract itself.

### Retainer

- Project `billingModel = RETAINER` with `contractAmount` as the retainer period amount
- Invoice defaults to full retainer amount; optional override amount
- Single invoice line per billing period
- Tracks total invoiced against contract amount when set

### Milestone

- Project `billingModel = MILESTONE`
- Milestones belong to the project with `name`, `amount`, optional `dueDate`
- Status workflow: `PLANNED` → `READY` → `INVOICED`
- Only `READY` milestones can be invoiced
- Invoice creates one line linked to the milestone. The milestone stays `READY` until the invoice is issued, then becomes `INVOICED`
- Does not mark time/expense entries as invoiced

## Rate precedence (time only, highest wins)

1. Project `billRateOverride`
2. ResourceProfile `billRate` for the person who logged time

## Rounding

- The draft writer rounds each line amount to Decimal(12,2), rounding half-cent ties away from zero. The invoice subtotal equals the sum of these posted line amounts. For example, two $0.005 charges produce two $0.01 lines and a $0.02 subtotal.
- Display two decimal places in UI and CSV export

## Invoice lifecycle

`DRAFT` → `SENT` → `PAID`

A draft holds WIP and is not realization. `SENT` and `PAID` are issued: only then are linked time, expenses, and milestones realized. Voiding a draft deletes it and returns time and expenses to `UNBILLED` and milestones to `READY`. Issued invoices cannot be voided.

Each issue or payment transition writes an audit log entry.

## Accounting export

See `specs/domain/accounting-export.md` — journal CSV with configurable chart of accounts and Xero / QuickBooks formats.

## Read-only correction review

[Local register review](../../docs/guides/exception-queue.md) treats each supplied fixed-fee order independently. Use the final record in a complete, ordered acceptance chain. Round the accepted fraction to cents before comparing net issued subtotals plus every open reservation. Report excess and available capacity separately, both floored at zero. An issued excess survives the removal of all drafts. If there is any excess, flag every remaining draft on the order for review. Otherwise flag only drafts referencing superseded sign-offs. A changed reference alone never increases the reported dollar excess. The queue does not authorize issuance or perform a transaction.

Use gross issued subtotals and the latest status of each credit note exactly once. On each invoice, pending and posted notes together cannot exceed the original amount. Subtract only posted credits carrying unique posting references. A pending note cannot release capacity. Reject unrelated invoice references, reused billing document IDs and duplicate posting IDs across the register. The review does not change invoice status, accounting entries, or the contract reservation check in the application.

### Replacement proposals

A planner must first validate the complete input register. Require the current revision and one proposed amount per original open draft on a single order. Preserve document IDs, owners, original references, issued and credit records. Each proposed amount is an integer from zero through the original draft amount in cents. Zero defers the entire request. A proposal replaces all open reservations for comparison purposes only. Show excess and unused capacity against net issued plus the proposed amounts. Only Finance can change the underlying reservations. The projected split grants no approval or right to invoice.
