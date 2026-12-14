"use client";

import { useState } from "react";
import { planRebill } from "@/lib/billing/review-register";
import register from "../queue/register.json";
import { readSplit, withSplit, WorksheetNav } from "./worksheet";

const warehouse = register.orders[0];
const original = warehouse.drafts.map(draft => draft.amountCents);
const prices = new Intl.NumberFormat("en-US", { style: "currency", currency: "USD", maximumFractionDigits: 0 });
const usd = (cents: number) => prices.format(cents / 100);
const guide = "https://github.com/SafetyMP/Professional-Service-Automation/blob/main/docs/guides/rebilling.md";

function preview(amounts: number[]) {
  return planRebill(register, "WD-14", "A3", warehouse.drafts.map((draft, index) =>
    ({ id: draft.id, amountCents: amounts[index] })));
}

const received = preview(original);
const row = received.original;
const headroom = row.acceptedCents - row.netIssuedCents;
const previous = row.revisions[row.revisions.length - 2];

function memo(plan: ReturnType<typeof preview>) {
  return [
    "SIMULATION • PROJECT ACCOUNTING • USD • WD-14 • 31 JUL 2026",
    "To Finance, Jo Park and Sam Reed",
    "",
    "Please hold both original drafts. This proposal assumes replacement of the originals.",
    "Check scope against A3 and confirm the purchase order before redrafting.",
    ...plan.lines.map(line => line.owner + " (" + line.id + ", based on " + line.revision + ") — " +
      usd(line.amountCents) + " requested, " + usd(line.proposedCents) + " proposed, " + usd(line.deferredCents) + " deferred."),
    "",
    "Client sign-off A3: " + usd(row.acceptedCents),
    "Issued I-041: " + usd(row.netIssuedCents),
    "Proposed drafts: " + usd(plan.proposedCents),
    "Remaining capacity: " + usd(plan.unusedCents),
    "No approvals, invoices or payments have been recorded.",
    "",
    "Replay with the sample register",
    "npm run --silent review:register -- src/app/case/queue/register.json --plan WD-14 A3 " +
      plan.lines.map(line => line.id + "=" + line.proposedCents).join(" "),
  ].join("\n");
}

export function RebillPlan({ queueHref, split }: { queueHref: string; split?: string | null }) {
  const [amounts, setAmounts] = useState(() => readSplit(split));
  const plan = preview(amounts);
  const over = plan.overCents > 0;
  const outcome = over ? usd(plan.overCents) + " over" : plan.unusedCents ? usd(plan.unusedCents) + " unused" : "Exact fit";
  const outcomes = [
    { label: "Keep both", amounts: original },
    { label: "Defer all", amounts: [0, 0] },
    { label: "Split " + usd(headroom), amounts: [180000, 120000] },
  ];
  const width = (cents: number) => (cents * 100 / row.reservedCents) + "%";

  return <main className="rp">
    <WorksheetNav href={withSplit(queueHref, amounts)} />
    <header data-case-opening="psa">
      <p className="rp-kicker">Warehouse redesign &nbsp; / &nbsp; WD-14 &nbsp; / &nbsp; Simulation</p>
      <h1>Two teams want to bill {usd(row.reservedCents)}.</h1>
      <p>Bring project leads and Finance together before invoicing, while the firm can still prevent a dispute.
        The client cut sign-off from <s>{previous.acceptedBps / 100}%</s> to <ins>35%</ins> of a {usd(row.contractCents)} contract.
        With {usd(row.netIssuedCents)} already billed, <strong>only {usd(headroom)} remains.</strong> As project accountant, what can you bill without overcharging?</p>
    </header>
    <div className="rp-desk">
      <section className="rp-edit" aria-labelledby="rp-requests">
        <h2 id="rp-requests">Revise the requests</h2>
        <div role="group" aria-label="Compare billing plans" className="rp-options">
          {outcomes.map(option => <button key={option.label}
            aria-pressed={option.amounts.every((amount, i) => amount === amounts[i])}
            onClick={() => setAmounts(option.amounts)}>{option.label}</button>)}
        </div>
        <a className="rp-live" href="#rp-tally" data-over={over}>{outcome} · See Finance check ↓</a>
        {plan.lines.map((line, i) => <label className="rp-line" key={line.id}>
          <span><b>{line.owner} <small>· Project lead</small></b><strong>{usd(line.proposedCents)}</strong></span>
          <input type="range" min="0" max={line.amountCents} step="10000" value={line.proposedCents}
            aria-label={line.owner + " proposal"} aria-valuetext={usd(line.proposedCents)}
            onChange={event => setAmounts(amounts.map((x, index) => index === i ? Number(event.target.value) : x))} />
          <span><small>{line.id} · {usd(line.amountCents)} requested</small><small>{usd(line.deferredCents)} deferred</small></span>
        </label>)}
        <p className="rp-note">Ask Jo and Sam which work the client accepted. Finance must replace both original drafts, which still reserve {usd(row.reservedCents)}.</p>
      </section>
      <section className="rp-ledger" aria-labelledby="rp-tally" data-over={over}>
        <div className="rp-kicker" id="rp-tally">Finance check &nbsp; / &nbsp; 31 Jul 2026</div>
        <div role="status" aria-atomic="true">
          <h2>{outcome}</h2>
          <p>{over ? "Finance should hold both drafts. Ask Jo and Sam to defer " + usd(plan.overCents) + " more between them."
            : plan.unusedCents ? "Ask Jo and Sam to confirm another " + usd(plan.unusedCents) + " of eligible work before Finance closes the cycle."
              : "This plan keeps " + usd(plan.proposedCents) + " in this cycle and defers " + usd(plan.deferredCents) + ". Jo and Sam confirm the work before Finance redrafts."}</p>
        </div>
        <figure>
          <figcaption>Proposed drafts <strong>{usd(plan.proposedCents)}</strong></figcaption>
          <div className="rp-capacity" aria-hidden="true">
            <div style={{width: width(Math.min(plan.proposedCents, headroom))}} />
            <div style={{width: width(plan.overCents)}} />
            <span style={{left: width(headroom)}}>{usd(headroom)} limit</span>
          </div>
        </figure>
        <dl>
          <div><dt>Already billed · I-041</dt><dd>{usd(row.netIssuedCents)}</dd></div>
          <div><dt>With proposed drafts</dt><dd>{usd(plan.totalCents)}</dd></div>
          <div><dt>Client sign-off · A3</dt><dd>{usd(row.acceptedCents)}</dd></div>
        </dl>
        {over ? <p className="rp-locked">Bring the total within the limit to get a Finance memo.</p> :
          <a download="WD-14-proposal.txt" className="rp-export"
            href={"data:text/plain;charset=utf-8," + encodeURIComponent(memo(plan))}>Download Finance memo ↓</a>}
      </section>
    </div>
    <footer>
      <span>Professional Service Automation · Fictional USD figures. No invoices change.</span>
      {queueHref === "/case/queue" && <a href="/login">Sign in</a>}
      <a href={guide}>Use your own register locally ↗</a>
    </footer>
  </main>;
}
