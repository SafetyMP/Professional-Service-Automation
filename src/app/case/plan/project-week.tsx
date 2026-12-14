import { useState } from "react";
import { billingSource } from "../billing-source";
import { advanceWeek, startWeek, weekTotals, type Action, type Arrangement } from "./workweek";

const dollars = (n: number) => "$" + n.toLocaleString("en-US");

export function ProjectWeek() {
  const [mode, setMode] = useState<Arrangement>("hourly");
  const [weeks, setWeeks] = useState(() => ({ hourly: startWeek(), fixed: startWeek() }));
  const week = weeks[mode];
  const hourly = mode === "hourly";
  const { ledger, wip, available, position, hours, utilization } = weekTotals(mode, week);
  const excess = position?.overcommitted ?? 0;
  const invoice = week.invoice;
  const submitted = hourly && week.time === "SUBMITTED";
  const act = (action: Action) => setWeeks(state => ({
    ...state, [mode]: advanceWeek(mode, state[mode], action),
  }));

  function message() {
    if (excess) return invoice?.status === "DRAFT"
      ? "Void the draft to release its hold. Marking it sent would leave an issued excess for Finance to reconcile."
      : "Issued work exceeds the sign-off. Finance must reconcile the invoice with the client.";
    if (invoice?.status === "PAID") return "Payment recorded. The issued amount stays the same. Payment adds no second sale.";
    if (invoice?.status === "SENT") return "Issued. The reservation moved to issued value. It cannot be voided as a draft.";
    if (invoice) return hourly
      ? "Reserved. The hours still count as unbilled work, but another invoice cannot claim them. Try voiding this draft."
      : "Reserved. Lower acceptance to 70% to test a correction before issue.";
    if (week.released) return "Hold released. You can draft the available amount again. Issued invoices are unchanged.";
    if (!hourly) return available
      ? "A fixed fee depends on client acceptance. Draft the available balance, then revise the sign-off."
      : "The client has accepted exactly what was already issued.";
    if (submitted) return "The submitted hours count toward the project budget. Only approved hours count toward utilization.";
    return week.time === "REJECTED" ? "Rejected. The eight hours stay out of utilization and billing. Reset to try approval."
      : "Approved. Eight hours now qualify for a draft. They remain unbilled until issue.";
  }

  return <section className="rp-week" aria-labelledby="week-title">
    <div className="rp-week-heading">
      <h2 id="week-title">Run a project week</h2>
      <button type="button" onClick={() => {
        setWeeks({ hourly: startWeek(), fixed: startWeek() });
        setMode("hourly");
      }}>Reset week</button>
    </div>
    <p className="rp-week-context">Field study · 27–31 July · Two independent examples, each with $3,600 already issued.</p>
    <div className="rp-week-grid">
      <div className="rp-week-input">
        <div className="rp-options" role="group" aria-label="Billing arrangement">
          <button aria-pressed={hourly} onClick={() => setMode("hourly")}>Hourly work</button>
          <button aria-pressed={!hourly} onClick={() => setMode("fixed")}>Fixed fee</button>
        </div>
        {hourly ? <p>Lee has 24 approved hours in a 40-hour week. Another 8 hours at $150 each are {week.time.toLowerCase()}.</p> :
          <label htmlFor="acceptance">Client acceptance · <b>{week.acceptance}% of $6,000</b>
            <input id="acceptance" type="range" min={0} max={100} value={week.acceptance}
              onChange={event => act({ acceptance: Number(event.target.value) })} />
          </label>}
        <div className="rp-options" role="group" aria-label="Week actions" tabIndex={-1}
          onClick={event => {
            // Keep keyboard focus with the next action when its predecessor disappears.
            if (event.detail === 0) event.currentTarget.focus();
          }}>
          {submitted && <>
            <button onClick={() => act("approve")}>Approve 8 h</button>
            <button onClick={() => act("reject")}>Reject 8 h</button>
          </>}
          {!submitted && !invoice && <button disabled={!available} onClick={() => act("draft")}>
            {available ? "Draft " + dollars(available) : "No eligible work"}
          </button>}
          {invoice?.status === "DRAFT" && <>
            <button onClick={() => act("issue")}>Mark sent</button>
            <button onClick={() => act("void")}>Void draft</button>
          </>}
          {invoice?.status === "SENT" && <button onClick={() => act("paid")}>Mark paid</button>}
        </div>
      </div>
      <div className="rp-week-ledger" aria-live="polite">
        <dl>
          {hourly ? <>
            <div><dt>Utilization</dt><dd>{hours} / 40 h · {utilization}%</dd></div>
            <div><dt>Unbilled work</dt><dd>{dollars(wip)}</dd></div>
          </> : <div><dt>Accepted value</dt><dd>{dollars(position?.accepted ?? 0)}</dd></div>}
          <div><dt>Issued</dt><dd>{dollars(ledger.realized)}</dd></div>
          <div><dt>Reserved</dt><dd>{dollars(ledger.reserved)}</dd></div>
          <div><dt>{excess ? "Over approval" : "Available to draft"}</dt><dd>{dollars(excess || available)}</dd></div>
        </dl>
        <p>{message()}</p>
      </div>
    </div>
    <div className="rp-evidence">
      <strong>Rules</strong>
      <a href={billingSource + "lib/resources/utilization.ts"} target="_blank" rel="noopener noreferrer">Utilization ↗</a>
      <a href={billingSource + (hourly ? "lib/billing/realization.ts" : "lib/billing/contract-billing.ts")}
        target="_blank" rel="noopener noreferrer">{hourly ? "Work status" : "Progress billing"} ↗</a>
      <a href={billingSource + "src/app/case/plan/workweek.ts"} target="_blank" rel="noopener noreferrer">Week model ↗</a>
      <a href={billingSource + "tests/workweek.test.ts"} target="_blank" rel="noopener noreferrer">Workflow tests ↗</a>
    </div>
    <p className="rp-week-limit">Local simulation · One new invoice per example. No records, messages or payments leave the browser. Friday’s plan stays unchanged.</p>
  </section>;
}
