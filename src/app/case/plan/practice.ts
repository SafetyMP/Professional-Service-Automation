import { hasMinRole } from "@/lib/auth/rbac";
import { reservationFits } from "@/lib/billing/contract-reservation.generated";
import { invoiceSubtotalClass } from "@/lib/billing/invoice-ledger.generated";
import { journalSides } from "@/lib/billing/journal-sides.generated";
import { earnedProgressCents } from "@/lib/billing/progress-earned.generated";
import { reviewRegister } from "@/lib/billing/review-register";
import { validateMilestoneTotals } from "@/lib/milestones/validation";
import { computeInvoiceBasedRevenue } from "@/lib/reporting/contract-profitability";
import register from "../queue/register.json";

type Reference = [label: string, path: string];
type Example = [label: string, result: string | (() => string)];
type Topic = {
  title: string;
  question: string;
  overview: string;
  examples: Example[];
  verify: string;
  code: Reference[];
  checks: Reference[];
};

const dollars = (n: number) => n.toLocaleString("en-US", { style: "currency", currency: "USD", maximumFractionDigits: 0 });

function capacity(amount: number) {
  const result = validateMilestoneTotals([{ amount: 8000 }, { amount }], 12000);
  return result.valid ? dollars(result.total) + " scheduled · fits the contract"
    : dollars(result.total) + " scheduled · exceeds the contract by " + dollars(result.total - 12000);
}

function margin(model: "FIXED_FEE" | "MILESTONE") {
  const result = computeInvoiceBasedRevenue({
    billingModel: model, contractAmount: 12000, invoicedTotal: 8000,
    milestones: [{ amount: 8000, status: "INVOICED" }, { amount: 2500, status: "READY" }],
  });
  return dollars(result.billedRevenue) + " billed · " + dollars(result.unbilledRevenue) +
    " unbilled · " + dollars(result.billedRevenue + result.unbilledRevenue - 7000) + " margin";
}

function journal(sign: "positive" | "negative") {
  return journalSides.receivable[sign] + " $150 receivable · " + journalSides.service[sign] +
    " $120 services · " + journalSides.expense[sign] + " $30 expenses";
}

function credit(status: "pending" | "posted") {
  const order = register.orders[1];
  const [result] = reviewRegister({ currency: "USD", orders: [{ ...order,
    credits: [{ id: "C-01", invoiceId: order.issued[0].id, amountCents: 60000, status,
      ...(status === "posted" ? { postingId: "J-01" } : {}) }],
  }] });
  return dollars(result.netIssuedCents / 100) + " net issued · " +
    dollars(result.overcommittedCents / 100) + " above the corrected approval";
}

// Functions run shared browser-safe rules. Strings describe examples of server-side workflows.
export const practice: Topic[] = [
  {
    title: "Clients, projects and tasks",
    question: "Who can open an engagement?",
    overview: "Managers edit contacts, archive clients and set project budgets and billing models. A stored rate override takes priority over profile rates. They assign members and create or complete tasks.",
    examples: [
      ["Consultant", () => hasMinRole("CONSULTANT", "MANAGER") ? "Project setup allowed" : "Project setup denied"],
      ["Manager", () => hasMinRole("MANAGER", "MANAGER") ? "Project setup allowed" : "Project setup denied"],
    ],
    verify: "In the local app, create a client and a project as a manager. Add a member and complete a task. The role test checks the permission threshold only.",
    code: [["Contact editor", "src/app/clients/page.tsx"], ["Project workspace", "src/app/projects/[id]/page.tsx"], ["Clients", "lib/clients/service.ts"], ["Projects", "lib/projects/service.ts"], ["Actions", "src/app/actions.ts"], ["Roles", "lib/auth/rbac.ts"]],
    checks: [["Role hierarchy", "tests/rbac.test.ts"], ["Manager workflow", "tests/e2e/workflows.spec.ts"]],
  },
  {
    title: "Staffing, time and dashboard",
    question: "Why can a busy team look underused?",
    overview: "Admins set capacity, skills and cost and bill rates. Managers schedule allocations and approve or reject weekly project time. Budget burn includes submitted hours. Utilization counts approved hours only.",
    examples: [
      ["32 h submitted", "In a 40 h week with no other entries, budget burn includes 32 h. Utilization is 0%."],
      ["32 h approved", "Budget burn still includes 32 h. Utilization rises to 80%. Approved billable time can enter unbilled work."],
    ],
    verify: "Compare /resources/utilization with /dashboard before and after approval. A 44 h allocation for that week exceeds capacity either way. Allocations spanning weeks are prorated.",
    code: [["Workflow guide", "src/app/dashboard/workflows.tsx"], ["Week selection", "src/components/layout/week-navigation.tsx"], ["Profiles and plans", "lib/resources/service.ts"], ["Time approvals", "lib/time/service.ts"], ["Dashboard", "lib/dashboard/service.ts"]],
    checks: [["Role and week tests", "tests/e2e/workflows.spec.ts"], ["Approved hours", "tests/utilization.test.ts"], ["Dashboard smoke test", "tests/e2e/smoke.spec.ts"]],
  },
  {
    title: "Expenses and receipts",
    question: "Does approval make every cost billable?",
    overview: "Staff submit categorized expenses with optional receipts. Managers create categories, review category totals, approve individually or in bulk, or reject. The owner or a manager can retrieve a stored receipt.",
    examples: [
      ["Billable travel", "A $90 approved trip adds $90 to cost and $90 to billable work until invoiced."],
      ["Internal travel", "The same $90 approved trip adds cost only. It reduces project margin by $90."],
    ],
    verify: "Compare approved entries in /expenses and the profitability report. Receipt validation accepts JPG, PNG, WebP or PDF up to 5 MiB. The app needs persistent file storage.",
    code: [["Expense actions", "src/app/expenses/page.tsx"], ["Approval", "lib/expenses/service.ts"], ["Categories", "lib/expenses/categories.ts"], ["Totals", "lib/expenses/summary.ts"], ["Storage", "lib/expenses/receipt-storage.ts"], ["Read access", "src/app/api/expenses/[id]/receipt/route.ts"]],
    checks: [["Receipts", "tests/expenses.test.ts"], ["Expense forms", "tests/e2e/expenses.spec.ts"], ["Cost treatment", "tests/profitability.test.ts"]],
  },
  {
    title: "Milestones and delivery",
    question: "How much work can the team schedule?",
    overview: "A $12,000 milestone contract already includes an $8,000 design phase. Try two handover amounts. The project service checks the total before adding the next milestone.",
    examples: [["Add $4,000", () => capacity(4000)], ["Add $4,100", () => capacity(4100)]],
    verify: "In a milestone project, reorder planned work and mark a deliverable ready. Only ready milestones can be drafted. Invoiced milestones cannot be edited or deleted.",
    code: [["Schedule", "lib/milestones/service.ts"], ["Total check", "lib/milestones/validation.ts"], ["Eligibility", "lib/billing/milestone-billing.ts"]],
    checks: [["Amount limits", "tests/milestones-validation.test.ts"], ["Ready status", "tests/milestone-billing.test.ts"]],
  },
  {
    title: "Billing models and reservations",
    question: "Can two writers spend the same balance?",
    overview: "Time and materials uses approved, unbilled work at an agreed rate plus eligible expenses. Milestones use ready work. The form takes a fixed fee or retainer amount and supports accepted progress on fixed fees. Test a $100 contract with $75 already committed.",
    examples: [
      ["Request $25", () => reservationFits(BigInt(10000), BigInt(7500), BigInt(2500)) ? "Fits · $100 committed" : "Over the contract limit"],
      ["Request $75", () => reservationFits(BigInt(10000), BigInt(7500), BigInt(7500)) ? "Fits" : "Blocked · $150 would exceed the contract"],
    ],
    verify: "The database test races two $75 drafts under a project lock. One succeeds and a $25 final draft fits. Here only the integer-cent comparison runs. A missing agreed rate blocks a time draft.",
    code: [["Admin preview", "src/components/billing/invoice-generate-form.tsx"], ["Draft writer", "lib/billing/service.ts"], ["Progress and retainer", "lib/billing/contract-billing.ts"], ["Limit rule", "lib/billing/contract-reservation.generated.ts"]],
    checks: [["Concurrent writers", "tests/integration/contract-reservations.ts"], ["Rates", "tests/billing.test.ts"], ["Progress", "tests/contract-billing.test.ts"]],
  },
  {
    title: "Invoice lifecycle and documents",
    question: "When does a draft leave work in progress?",
    overview: "A draft holds source lines while they remain unbilled. Voiding the draft releases them. Issuing consumes them. Marking the invoice paid does not count it twice. Compare the ledger classifications.",
    examples: [
      ["Draft", () => "DRAFT → " + invoiceSubtotalClass.DRAFT],
      ["Issued", () => "SENT → " + invoiceSubtotalClass.SENT],
      ["Paid", () => "PAID → " + invoiceSubtotalClass.PAID],
    ],
    verify: "Run npm run realize locally. On an invoice, admins choose Mark Sent then Mark Paid, or Void draft before issue. These update local records only. Members can inspect lines, PDF, print and balanced journals even on drafts. No files are generated here.",
    code: [["Ledger rules", "lib/billing/realization.ts"], ["Status table", "lib/billing/invoice-ledger.generated.ts"], ["Invoice list", "src/app/invoices/page.tsx"], ["Invoice detail", "src/app/invoices/[id]/page.tsx"], ["PDF builder", "lib/billing/invoice-pdf.ts"], ["Lifecycle CLI", "scripts/realize-demo.ts"]],
    checks: [["Status and CSV", "tests/billing.test.ts"], ["PDF test", "tests/invoice-pdf.test.ts"]],
  },
  {
    title: "Project profitability",
    question: "Why does margin change with the billing model?",
    overview: "Compare a $12,000 contract with $8,000 billed, $2,500 in ready milestones and $7,000 in costs. Fixed fees count the contract balance. A milestone schedule counts the remaining listed work.",
    examples: [["Fixed fee", () => margin("FIXED_FEE")], ["Milestones", () => margin("MILESTONE")]],
    verify: "This example subtracts fixed costs from the reporting rule’s billed and unbilled totals. In /reports/profitability, compare project and person detail, expense categories and labor costs. Margin includes unbilled work and differs from cash collected.",
    code: [["Contract calculation", "lib/reporting/contract-profitability.ts"], ["Profitability service", "lib/reporting/service.ts"], ["Report", "src/app/reports/profitability/page.tsx"]],
    checks: [["Contract balances", "tests/contract-profitability.test.ts"], ["Project margins", "tests/profitability.test.ts"]],
  },
  {
    title: "Posting and journals",
    question: "How does a reversal affect the ledger?",
    overview: "Invoice lines round to cents before summation. A mismatch between the subtotal and posted lines blocks journal output. Inspect the generated debit and credit directions for $120 of services and $30 of expenses.",
    examples: [["Positive lines", () => journal("positive")], ["Negative lines", () => journal("negative")]],
    verify: "The admin batch excludes drafts. Compare generic, Xero and QuickBooks formats in the tests. One mismatched subtotal suppresses all three journal formats for a batch. The browser only looks up directions.",
    code: [["Line rounding", "lib/billing/posting.ts"], ["Journal sides", "lib/billing/journal-sides.generated.ts"], ["Reconciliation", "lib/billing/journal-postings.ts"], ["Formats", "lib/billing/accounting-export.ts"], ["Accounts", "lib/settings/accounting.ts"]],
    checks: [["Rounding", "tests/invoice-posting.test.ts"], ["Balance", "tests/journal-balance.test.ts"], ["Formats", "tests/accounting-export.test.ts"]],
  },
  {
    title: "Xero and QuickBooks",
    question: "What reaches the accounting provider?",
    overview: "Admins connect and disconnect providers and push invoice journals. OAuth state is signed. Production token exchange and refresh require a stable encryption key. A saved journal ID prevents a repeat push for that provider.",
    examples: [
      ["Xero", "Manual journal · A $120 service credit maps to a −120 line amount and an account code."],
      ["QuickBooks", "Journal entry · The credit uses a positive 120 amount, a Credit posting type and an account reference."],
    ],
    verify: "Inspect mappings and token tests locally. A live push requires credentials, a connection and provider access. No request runs here. A missing local ID after an interrupted push requires reconciliation.",
    code: [["Connection settings", "src/app/settings/accounting/page.tsx"], ["Xero push", "lib/accounting/xero/push-invoice.ts"], ["QuickBooks push", "lib/accounting/quickbooks/push-invoice.ts"], ["Connections", "lib/accounting/connections.ts"], ["State", "lib/accounting/oauth-state.ts"], ["Token vault", "lib/crypto/token-vault.ts"]],
    checks: [["Settings access", "tests/e2e/accounting.spec.ts"], ["Xero mapping", "tests/milestones-validation.test.ts"], ["QuickBooks mapping", "tests/quickbooks-journals.test.ts"], ["Refresh", "tests/accounting-connections.test.ts"], ["OAuth", "tests/oauth-state.test.ts"]],
  },
  {
    title: "Identity, isolation and audit",
    question: "Can approval rights authorize an invoice?",
    overview: "NextAuth checks credentials and organization membership. Server actions check roles. Prisma transactions set the organization for PostgreSQL row policies. Compare who clears the invoice creation role check.",
    examples: [
      ["Manager", () => hasMinRole("MANAGER", "ADMIN") ? "Can generate invoices" : "Can approve time · cannot generate invoices"],
      ["Admin", () => hasMinRole("ADMIN", "ADMIN") ? "Can approve time and generate invoices" : "Cannot generate invoices"],
    ],
    verify: "Run npm run tenancy only on a disposable database. Inspect audit rows for time, expense and invoice actions. The event bus calls in-process handlers without durable delivery. This role check does not test database isolation.",
    code: [["Session", "lib/auth/config.ts"], ["Transaction", "lib/tenancy/with-org-context.ts"], ["Row policies", "prisma/rls.sql"], ["Audit", "lib/audit/write-audit-log.ts"], ["Events", "lib/events/bus.ts"]],
    checks: [["Isolation check", "scripts/tenancy-proof.mjs"], ["Action access", "tests/adversarial-deny.test.ts"], ["Role checks", "tests/rbac.test.ts"]],
  },
  {
    title: "Register and credit review",
    question: "When does a credit reduce exposure?",
    overview: "RD-07 has $16,000 issued against a revised $14,400 approval. Switch a $600 credit between pending and posted. This runs the same read-only register review as the exception queue.",
    examples: [["Pending credit", () => credit("pending")], ["Posted credit", () => credit("posted")]],
    verify: "Run npm run review:register -- src/app/case/queue/register.json locally. Add --plan with the latest revision and a replacement for each draft. A snapshot cannot detect missing documents or verify client sign-off.",
    code: [["CLI", "scripts/review-register.ts"], ["Parser", "lib/billing/parse-register.ts"], ["Register rules", "lib/billing/review-register.ts"], ["Queue", "src/app/case/queue/billing-queue.tsx"]],
    checks: [["Revisions and credits", "tests/review-register.test.ts"], ["Plan checks", "tests/rebill-plan.test.ts"], ["Queue flow", "tests/e2e/exception-queue.spec.ts"]],
  },
  {
    title: "Builds and formal checks",
    question: "Which calculations have formal checks?",
    overview: "Lean checks ledger classification, reservations, progress rounding and journal balance under stated assumptions. Try 50% of a contract in integer cents. A half cent rounds up before prior invoices are deducted.",
    examples: [
      ["$256.02", () => "Earned " + earnedProgressCents(BigInt(25602), BigInt(50), BigInt(1)) + " cents"],
      ["$256.03", () => "Earned " + earnedProgressCents(BigInt(25603), BigInt(50), BigInt(1)) + " cents"],
    ],
    verify: "Run npm run verify:lean and npm run verify:posting locally. Proofs do not establish authorization or settlement. npm run build:demo bundles the read-only case. The Next.js app needs PostgreSQL, migrations and row policies.",
    code: [["Generated rounding", "lib/billing/progress-earned.generated.ts"], ["Proofs", "formal/README.md"], ["Demo build", "scripts/build-demo.ts"], ["Schema", "prisma/schema.prisma"], ["Runtime", "docker/docker-entrypoint.sh"]],
    checks: [["Posting adapter", "scripts/verify-invoice-posting.ts"], ["Browser checks", "scripts/check-demo.ts"], ["CI", ".github/workflows/ci.yml"]],
  },
];
