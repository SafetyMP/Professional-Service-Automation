import Link from "next/link";
import { redirect } from "next/navigation";
import { FileText } from "lucide-react";
import { auth } from "@/lib/auth/config";
import { prisma } from "@/lib/db/prisma";
import { invoiceLedgerTotals } from "@/lib/billing/realization";
import { listInvoices, journalDownloads } from "@/lib/billing/service";
import { listProjects } from "@/lib/projects/service";
import { listReadyMilestones } from "@/lib/milestones/service";
import { getChartOfAccounts } from "@/lib/settings/accounting";
import { AppShell } from "@/components/layout/app-shell";
import { InvoiceGenerateForm } from "@/components/billing/invoice-generate-form";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { PageHeader } from "@/components/ui/page-header";
import { Alert } from "@/components/ui/alert";
import { EmptyState } from "@/components/ui/empty-state";
import { generateInvoiceAction } from "@/app/actions";
import { hasMinRole } from "@/lib/auth/rbac";
import { formatCurrency } from "@/lib/utils/format";

export default async function InvoicesPage({
  searchParams,
}: {
  searchParams: Promise<{ error?: string; project?: string }>;
}) {
  const { error, project: requestedProject } = await searchParams;
  const session = await auth();
  if (!session?.user) redirect("/login");

  const org = await prisma.organization.findUnique({
    where: { id: session.user.organizationId },
  });
  const [invoices, projects, accounts] = await Promise.all([
    listInvoices(session.user.organizationId),
    listProjects(session.user.organizationId),
    getChartOfAccounts(session.user.organizationId),
  ]);
  const isAdmin = hasMinRole(session.user.role, "ADMIN");
  const activeProjects = projects.filter((project) => project.status === "ACTIVE");
  const subtotals = new Map<string, { status: "DRAFT" | "SENT" | "PAID"; subtotal: number }[]>();
  for (const invoice of invoices) {
    const rows = subtotals.get(invoice.projectId) ?? [];
    rows.push({ status: invoice.status, subtotal: Number(invoice.subtotal) });
    subtotals.set(invoice.projectId, rows);
  }
  const invoiceProjects = await Promise.all(
    activeProjects.map(async (project) => {
      const ledger = invoiceLedgerTotals(subtotals.get(project.id) ?? []);
      const readyMilestones =
        project.billingModel === "MILESTONE"
          ? await listReadyMilestones(session.user.organizationId, project.id)
          : [];
      return {
        id: project.id,
        name: project.name,
        billingModel: project.billingModel,
        contractAmount: project.contractAmount == null ? null : Number(project.contractAmount),
        ledger,
        readyMilestones: readyMilestones.map((milestone) => ({
          id: milestone.id,
          name: milestone.name,
          amount: Number(milestone.amount),
        })),
      };
    }),
  );
  const exportableInvoices = invoices.filter((inv) => inv.status !== "DRAFT");
  const journalPayload = exportableInvoices.map((inv) => ({
    invoiceNumber: inv.invoiceNumber,
    issueDate: inv.issueDate,
    clientName: inv.project.client.name,
    subtotal: inv.subtotal,
    lines: inv.lines,
  }));
  const downloads = isAdmin && journalPayload.length ? journalDownloads(journalPayload, accounts) : null;
  const { journalCsv, xeroCsv, quickBooksCsv } = downloads ?? {};

  return (
    <AppShell orgName={org?.name ?? session.user.organizationSlug} userName={session.user.name} userRole={session.user.role}>
      <PageHeader
        title="Invoices"
        description="Generate draft invoices from WIP or contract billing."
        actions={
          isAdmin && journalCsv ? (
            <div className="flex flex-wrap gap-2">
              <a
                href={`data:text/csv;charset=utf-8,${encodeURIComponent(journalCsv)}`}
                download="invoices-journal.csv"
              >
                <Button type="button" variant="outline">
                  Journal CSV
                </Button>
              </a>
              {xeroCsv && (
                <a
                  href={`data:text/csv;charset=utf-8,${encodeURIComponent(xeroCsv)}`}
                  download="invoices-xero.csv"
                >
                  <Button type="button" variant="outline">
                    Xero CSV
                  </Button>
                </a>
              )}
              {quickBooksCsv && (
                <a
                  href={`data:text/csv;charset=utf-8,${encodeURIComponent(quickBooksCsv)}`}
                  download="invoices-quickbooks.csv"
                >
                  <Button type="button" variant="outline">
                    QuickBooks CSV
                  </Button>
                </a>
              )}
            </div>
          ) : undefined
        }
      />

      {downloads?.error && <Alert variant="destructive" className="mb-6">{downloads.error}</Alert>}
      {error && <Alert variant="destructive" className="mb-6">{error}</Alert>}

      {isAdmin && (
        <Card id="draft" className="mb-6 scroll-mt-20">
          <CardHeader>
            <CardTitle>Generate Draft Invoice</CardTitle>
          </CardHeader>
          <CardContent>
            <InvoiceGenerateForm key={requestedProject} requestedProject={requestedProject}
              projects={invoiceProjects} action={generateInvoiceAction} />
          </CardContent>
        </Card>
      )}

      {invoices.length === 0 ? (
        <EmptyState
          icon={FileText}
          title="No invoices yet"
          description="Generate a draft invoice from approved time, expenses, or contract billing."
        />
      ) : (
        <div className="grid grid-cols-1 gap-3">
          {invoices.map((inv) => (
            <Card key={inv.id} className="transition-shadow hover:shadow-[var(--shadow-elevated)]">
              <CardContent className="flex flex-col gap-2 py-4 sm:flex-row sm:items-center sm:justify-between sm:gap-4">
                <div className="min-w-0">
                  <Link
                    href={`/invoices/${inv.id}`}
                    className="font-semibold text-[var(--color-foreground)] hover:text-[var(--color-primary)]"
                  >
                    {inv.invoiceNumber}
                  </Link>
                  <p className="truncate text-sm text-[var(--color-muted-foreground)]">
                    {inv.project.name} — {inv.project.client.name}
                  </p>
                </div>
                <div className="flex shrink-0 items-center justify-between gap-4 text-right">
                  <p className="tabular-nums font-semibold">${formatCurrency(Number(inv.subtotal))}</p>
                  <Badge variant={inv.status === "PAID" ? "success" : inv.status === "DRAFT" ? "warning" : "default"}>
                    {inv.status}
                  </Badge>
                </div>
              </CardContent>
            </Card>
          ))}
        </div>
      )}
    </AppShell>
  );
}
