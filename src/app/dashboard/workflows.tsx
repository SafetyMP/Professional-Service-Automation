import Link from "next/link";
import type { OrgRole } from "@prisma/client";
import { hasMinRole } from "@/lib/auth/rbac";
import { listPendingApprovals } from "@/lib/time/service";
import { listPendingExpenseApprovals } from "@/lib/expenses/service";

export async function Workflows({ role, organizationId }: { role: OrgRole; organizationId: string }) {
  const manager = hasMinRole(role, "MANAGER");
  const admin = hasMinRole(role, "ADMIN");
  const [times, expenses] = manager ? await Promise.all([
    listPendingApprovals(organizationId),
    listPendingExpenseApprovals(organizationId),
  ]) : [[], []];

  return <section aria-label="Workflows" className="my-6 rounded-xl border bg-white text-sm
    [&_a]:inline-flex [&_a]:min-h-9 [&_a]:items-center [&_a]:font-semibold [&_a]:text-teal-800
    [&_a]:underline [&_a]:underline-offset-4">
    <div className="flex flex-wrap items-center gap-x-6 gap-y-1 px-5 py-3">
      <h2 className="font-semibold">{manager ? "Awaiting approval" : "Submit your work"}</h2>
      <Link href={times.length ? "/time#approvals" : "/time"}>
        {manager ? `Time entries (${times.length})` : "Log time"}
      </Link>
      <Link href={expenses.length ? "/expenses#approvals" : "/expenses"}>
        {manager ? `Expense entries (${expenses.length})` : "Add expenses"}
      </Link>
      <Link href="/reports/profitability">Review project margins</Link>
    </div>
    <details className="border-t px-5">
      <summary className="cursor-pointer py-3 font-semibold">Workflow guide and feature limits</summary>
      <div className="grid gap-x-8 gap-y-4 pb-5 leading-relaxed text-slate-700 md:grid-cols-2">
        <div>
          <h3 className="font-semibold text-slate-950">Engagements · Available</h3>
          <p>{manager ? "Set up a client and project, assign the team and plan allocations."
            : "Check project tasks and weekly capacity. Managers assign teams and review entries."}
            {" "}Utilization counts approved hours. Budget burn also counts submitted hours.</p>
          <div className="flex flex-wrap gap-x-4"><Link href="/clients">Clients</Link>
            <Link href="/projects">Projects</Link><Link href="/resources">Staffing</Link>
            <Link href="/resources/utilization">Weekly utilization</Link></div>
        </div>
        <div>
          <h3 className="font-semibold text-slate-950">Billing · Available</h3>
          <p>{admin ? "Open an active project to draft from approved work, fixed fees, retainers or ready milestones. Preview fixed-fee progress before generating."
            : "Open an invoice to inspect its lines. Administrators generate, issue and void drafts."}
            {" "}A draft can reserve work that still appears unbilled.</p>
          <Link href="/invoices">{admin ? "Review drafts and journals" : "View invoices"}</Link>
        </div>
        {manager && <div>
          <h3 className="font-semibold text-slate-950">Accounting · Connection required for posting</h3>
          <p>Map receivables and revenue to accounts. An administrator connects Xero or QuickBooks and pushes journals.
            Check provider records before retrying an interrupted push.</p>
          <Link href="/settings/accounting">Check accounts and connections</Link>
        </div>}
        <div>
          <h3 className="font-semibold text-slate-950">Approval changes · Read-only simulation</h3>
          <p>Practice revising two drafts after a client changes scope. The example uses fictional orders.
            Client sign-off and corrections still need manual reconciliation with your records.</p>
          <Link href="/case/plan" target="_blank" rel="noopener noreferrer">Try the separate case in a new tab ↗</Link>
        </div>
      </div>
    </details>
  </section>;
}
