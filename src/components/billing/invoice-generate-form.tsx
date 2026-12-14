"use client";

import Link from "next/link";
import { formatCurrency } from "@/lib/utils/format";
import { progressBillingPosition } from "@/lib/billing/contract-billing";
import { useMemo, useState } from "react";
import { format, subDays } from "date-fns";
import { Button } from "@/components/ui/button";
import { Input, Label, Select } from "@/components/ui/input";

export type InvoiceProjectOption = {
  id: string;
  name: string;
  billingModel: string;
  contractAmount: number | null;
  ledger: { committed: number; realized: number; reserved: number };
  readyMilestones: Array<{ id: string; name: string; amount: number }>;
};

function defaultDateRange() {
  const end = new Date();
  const start = subDays(end, 30);
  return {
    startDate: format(start, "yyyy-MM-dd"),
    endDate: format(end, "yyyy-MM-dd"),
  };
}

export function InvoiceGenerateForm({
  projects,
  requestedProject,
  action,
}: {
  projects: InvoiceProjectOption[];
  requestedProject?: string;
  action: (formData: FormData) => void | Promise<void>;
}) {
  const activeProjects = projects.filter((project) => project.name);
  const [projectId, setProjectId] = useState(
    requestedProject === undefined ? activeProjects[0]?.id ?? ""
      : activeProjects.find(project => project.id === requestedProject)?.id ?? "",
  );
  const [progress, setProgress] = useState("");
  const dateDefaults = useMemo(() => defaultDateRange(), []);
  const selected = useMemo(
    () => activeProjects.find((project) => project.id === projectId),
    [activeProjects, projectId],
  );

  const isContract =
    selected?.billingModel === "FIXED_FEE" || selected?.billingModel === "RETAINER";
  const isMilestone = selected?.billingModel === "MILESTONE";

  const hasProgress = selected?.billingModel === "FIXED_FEE" && progress !== "";
  const percentage = hasProgress ? Number(progress) : 100;
  const balance = isContract && selected?.contractAmount && selected.contractAmount > 0
    ? progressBillingPosition(selected.contractAmount, selected.ledger.committed, 100) : null;
  const preview = !hasProgress ? balance
    : balance && selected?.contractAmount && percentage >= 0 && percentage <= 100
      ? progressBillingPosition(selected.contractAmount, selected.ledger.committed, percentage) : null;
  const blocked = hasProgress ? !preview?.available : preview?.available === 0;

  return (
    <form action={action} className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
      <div>
        <Label htmlFor="projectId">Project</Label>
        <Select
          id="projectId"
          name="projectId"
          required
          value={projectId}
          onChange={(event) => {
            setProjectId(event.target.value);
            setProgress("");
          }}
        >
          {!selected && <option value="">Choose an active project</option>}
          {activeProjects.map((project) => (
            <option key={project.id} value={project.id}>
              {project.name} ({formatBillingModel(project.billingModel)})
            </option>
          ))}
        </Select>
      </div>

      {!selected ? (
        <p className="col-span-full text-sm">Select an active project before drafting. A closed or unavailable project cannot be used here.</p>
      ) : isMilestone ? (
        <>
          <div>
            <Label htmlFor="milestoneId">Ready Milestone</Label>
            <Select id="milestoneId" name="milestoneId" required>
              {selected?.readyMilestones.length ? (
                selected.readyMilestones.map((milestone) => (
                  <option key={milestone.id} value={milestone.id}>
                    {milestone.name} (${milestone.amount.toFixed(2)})
                  </option>
                ))
              ) : (
                <option value="">No ready milestones</option>
              )}
            </Select>
          </div>
          <div className="flex items-end">
            <Button type="submit" disabled={!selected || !selected.readyMilestones.length}>
              Generate
            </Button>
          </div>
          <p className="text-sm text-[var(--color-muted-foreground)] sm:col-span-2 lg:col-span-4">
            <Link href={`/projects/${selected.id}#deliverables`} className="text-teal-800 underline">
              Review milestone readiness
            </Link> before invoicing.
          </p>
        </>
      ) : isContract ? (
        <>
          <div>
            <Label htmlFor="amount">
              {selected?.billingModel === "RETAINER" ? "Retainer Amount" : "Invoice Amount"}
            </Label>
            <Input
              key={`${projectId}-amount`}
              id="amount"
              name="amount"
              type="number"
              step="0.01"
              min="0.01"
              disabled={hasProgress}
              defaultValue={balance?.available.toFixed(2) ?? ""}
            />
          </div>
          {selected?.billingModel === "FIXED_FEE" && (
            <div>
              <Label htmlFor="percentComplete">Or % Complete</Label>
              <Input
                id="percentComplete"
                name="percentComplete"
                type="number"
                value={progress}
                onChange={event => setProgress(event.target.value)}
                step="0.01"
                min="0"
                max="100"
                placeholder="Optional"
              />
            </div>
          )}
          <div className="flex items-end">
            <Button type="submit" disabled={blocked} className="disabled:bg-slate-200 disabled:text-slate-700 disabled:opacity-100">Generate</Button>
          </div>
          <div aria-live="polite" className="col-span-full space-y-1 rounded-lg bg-slate-50 p-4 text-sm text-slate-800">
            <p>Issued ${formatCurrency(selected.ledger.realized)} · Open drafts ${formatCurrency(selected.ledger.reserved)}
              {selected.contractAmount != null && ` · Contract $${formatCurrency(selected.contractAmount)}`}</p>
            {preview && <p className={blocked ? "font-semibold text-red-800" : "font-semibold text-teal-800"}>
              {hasProgress ? `At ${progress}% accepted` : "At the contract limit"} · {preview.overcommitted > 0
                ? `$${formatCurrency(preview.overcommitted)} over. Reconcile commitments before drafting.`
                : preview.available === 0 ? "Fully committed. No additional draft available."
                : `$${formatCurrency(preview.available)} available`}
            </p>}
            {hasProgress && !preview && <p>Enter a positive contract amount on the project and a percentage from 0 to 100.</p>}
            <p>Preview only. Confirm client approval separately. The server rechecks commitments when generating a draft.</p>
          </div>
        </>
      ) : (
        <>
          <div>
            <Label htmlFor="startDate">From</Label>
            <Input
              id="startDate"
              name="startDate"
              type="date"
              required
              defaultValue={dateDefaults.startDate}
            />
          </div>
          <div>
            <Label htmlFor="endDate">To</Label>
            <Input
              id="endDate"
              name="endDate"
              type="date"
              required
              defaultValue={dateDefaults.endDate}
            />
          </div>
          <div className="flex items-end">
            <Button type="submit">Generate</Button>
          </div>
          <p className="text-sm text-[var(--color-muted-foreground)] sm:col-span-2 lg:col-span-4">
            Includes approved, unbilled time and expenses in the selected date range.
          </p>
        </>
      )}
    </form>
  );
}

function formatBillingModel(model: string): string {
  switch (model) {
    case "FIXED_FEE":
      return "Fixed Fee";
    case "RETAINER":
      return "Retainer";
    case "MILESTONE":
      return "Milestone";
    default:
      return "T&M";
  }
}
