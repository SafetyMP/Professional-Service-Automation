# Professional Service Automation

Two project leads prepare invoices separately against the same client approval. If Finance first compares their requests after billing, the client may be the one who catches a duplicate claim. Friday close lets both leads reconcile the bill with Finance before it goes out, while there’s still time to bill the work the client accepted.

**[Try Friday close](https://safetymp.github.io/Professional-Service-Automation/)** · [Documentation](docs/README.md) · [Set up the app](docs/engineering/development.md#local-setup)

[SafetyMP · Why two project leads need one view of the client’s approval](https://github.com/SafetyMP/SafetyMP/blob/main/docs/lessons/psa.md)

## What can we bill this cycle?

Two teams want to bill $10,000. Both drafts fit until the client calls. Read the correction, remove one reservation at a time, then negotiate a replacement. In the on-screen Finance memo, ask the project leads which work the client accepted. Compare holding the drafts with replacing them. The controller can see both unsupported charges and accepted work left out of the bill.

**Technical** lets you test a different sign-off against your plan. Restore the approval to resume the same decision. The figures are fictional and no invoices change.

[![Friday close showing both teams’ requests and $2,000 available under the original approval.](docs/images/friday-close.png)](https://safetymp.github.io/Professional-Service-Automation/)

## Quick start

Run the same proposal locally with Node.js 22 and npm 10.9.2. This example needs no database.

```sh
npm ci
npm run --silent review:register -- src/app/case/queue/register.json --plan WD-14 A3 D-042=180000 D-043=120000
```

Expect `proposedCents` of 300000 and `overCents` of 0. Owners still need to confirm scope. [Review your own file](docs/guides/rebilling.md) or [check the credit case](https://safetymp.github.io/Professional-Service-Automation/?order=RD-07).

The [connected app](docs/engineering/development.md) also tracks approved time, work in progress, invoices and project margin. Use a disposable database and the guarded setup instructions. **`npm run db:seed` resets data.** Read [accounting configuration](docs/engineering/deploy.md#optional-accounting-integrations) before connecting a provider.

## Verify or contribute

Run `./scripts/verify.sh` for lint, types, unit tests, module boundaries and Prisma validation. [Billing checks](formal/README.md) explain what Lean covers. [CI](.github/workflows/ci.yml) also exercises PostgreSQL and the browser.

[Contributing](.github/CONTRIBUTING.md) · [Security](.github/SECURITY.md) · [Apache 2.0](LICENSE) · [SafetyMP](https://github.com/SafetyMP/SafetyMP)
