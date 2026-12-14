"use client";

import { useState } from "react";
import { planRebill, reviewRegister } from "@/lib/billing/review-register";
import register from "../queue/register.json";
import { TechnicalCheck } from "./technical-check";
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

const row = preview(original).original;
const [prior] = reviewRegister({ currency: "USD", orders: [
  { ...warehouse, revisions: warehouse.revisions.slice(0, -1) },
] });
const headroom = row.acceptedCents - row.netIssuedCents;
const outcomes = [
  { label: "Keep both", amounts: original },
  { label: "Defer all", amounts: [0, 0] },
  { label: "Split " + usd(headroom), amounts: [180000, 120000] },
];

// Simulated responses to the scope inquiry, separate from client acceptance and the ledger.
const confirmed = [
  { work: "Layout drawings", cents: 190000 },
  { work: "Receiving plan", cents: 110000 },
];

type Plan = ReturnType<typeof preview>;
function FinanceMemo({ plan, scopeChecked, onCheck, onMatch }: {
  plan: Plan; scopeChecked: boolean; onCheck: () => void; onMatch: () => void;
}) {
  const [action, setAction] = useState<"review" | "held" | "replaced">("review");
  const mismatch = plan.lines.find((line, i) => line.proposedCents > confirmed[i].cents);
  const over = plan.overCents > 0;
  const ready = scopeChecked && !over && !mismatch;
  const aligned = plan.lines.every((line, i) => line.proposedCents === confirmed[i].cents);

  return <section className="rp-memo" aria-label="Finance memo">
    <div className="rp-kicker">Finance memo · WD-14 · Simulation</div>
    <h2>{over ? "Hold both originals" : !scopeChecked ? "Which work did the client accept?" :
      mismatch ? "The total fits. One team still needs a revision." :
        action === "replaced" ? "Replacement preview" : "Review the proposed split"}</h2>
    <p>Jo and Sam’s original drafts still reserve <strong>{usd(row.reservedCents)}</strong>.
      The amounts below would replace those reservations. Invoice I-041 stays at {usd(row.netIssuedCents)}.</p>
    <div className="rp-lines">
      {plan.lines.map((line, i) => <div key={line.id}>
        <strong>{line.owner} · {line.id}</strong>
        <span>{usd(line.amountCents)} reserved under {line.revision}</span>
        <span>{usd(line.proposedCents)} proposed · {usd(line.deferredCents)} deferred</span>
        {scopeChecked && <b>{confirmed[i].work} · {usd(confirmed[i].cents)} confirmed</b>}
      </div>)}
    </div>
    <div aria-live="polite">
      {over ? <p>The proposal exceeds A3 by {usd(plan.overCents)}. Adjust either lead’s amount before Finance can proceed.</p>
        : !scopeChecked ? <p>The client accepted 35% overall. Ask the leads how much of that covers each deliverable.</p>
          : mismatch ? <p>{mismatch.owner} requested more than the client accepted for that work. Finance needs a revised split.</p>
            : action === "held" ? <p>Holding leaves both reservations in place. The original register is still {usd(row.overcommittedCents)} over A3.</p>
              : action === "replaced" ? <p>Replacing both drafts would bring commitments to {usd(plan.totalCents)}, leaving {usd(plan.unusedCents)} available. Finance must verify the purchase order before issue. Nothing was sent.</p>
                : <p>The leads’ simulated replies cover this split. Finance can compare holding the originals with replacing them.</p>}
    </div>
    <div className="rp-options">
      {!scopeChecked && !over && <button className="rp-primary" onClick={onCheck}>Ask Jo and Sam about scope</button>}
      {scopeChecked && !aligned && <button onClick={onMatch}>Match confirmed work</button>}
      {ready && <>
        <button aria-pressed={action === "held"} onClick={() => setAction("held")}>Hold originals</button>
        <button aria-pressed={action === "replaced"} onClick={() => setAction("replaced")}>Preview replacement</button>
      </>}
    </div>
  </section>;
}

export function RebillPlan({ queueHref, split }: { queueHref: string; split?: string | null }) {
  const [amounts, setAmounts] = useState(() => readSplit(split));
  const [revised, setRevised] = useState(Boolean(split));
  const [scopeChecked, setScopeChecked] = useState(false);
  const [testing, setTesting] = useState(!split);
  const plan = preview(amounts);
  const approval = revised ? row : prior;
  const gap = revised ? plan.unusedCents - plan.overCents : prior.availableCents - prior.overcommittedCents;
  const capacity = approval.acceptedCents - approval.netIssuedCents;
  const over = gap < 0;
  const outcome = over ? usd(-gap) + " over" : gap ? usd(gap) + " " + (testing ? "available" : "unused") : "Exact fit";
  const width = (cents: number) => (cents * 100 / Math.max(row.reservedCents, capacity)) + "%";
  function change(next: number[], reservations = false) {
    setTesting(reservations);
    setAmounts(next);
  }
  function reset() {
    setRevised(false);
    setScopeChecked(false);
    change(original, true);
  }

  return <main className="rp" id="worksheet">
    <WorksheetNav href={revised ? withSplit(queueHref, amounts) : queueHref} />
    <header data-case-opening="psa">
      <p className="rp-kicker">Warehouse redesign &nbsp; / &nbsp; WD-14 &nbsp; / &nbsp; Simulation</p>
      <h1>Two teams want to bill {usd(row.reservedCents)}.</h1>
      <p>You’re the project accountant. Help the project leads and Finance agree on one bill before the client has to dispute it.
        {revised ? <> The client cut sign-off from <s>50%</s> to <ins>35%</ins> of {usd(row.contractCents)}.
          With {usd(row.netIssuedCents)} already billed, <strong>only {usd(headroom)} remains.</strong></>
          : <> The client signed off on half the {usd(row.contractCents)} contract. Both drafts fit, but a new client message just arrived.</>}</p>
    </header>
    <div className="rp-desk">
      <section className="rp-edit" aria-labelledby="rp-requests">
        <h2 id="rp-requests">{revised ? "Revise the requests" : "Friday’s billing run"}</h2>
        {revised && <div role="group" aria-label="Compare billing plans" className="rp-options">
          {outcomes.map(option => <button key={option.label}
            aria-pressed={option.amounts.every((amount, i) => amount === amounts[i])}
            onClick={() => change(option.amounts)}>{option.label}</button>)}
        </div>}
        <a className="rp-live" href="#rp-tally" data-over={over}>{outcome} · See Finance check ↓</a>
        {plan.lines.map((line, i) => <div className="rp-line" key={line.id}>
          <span><b>{line.owner} <small>· Project lead</small></b><strong>{usd(line.proposedCents)}</strong></span>
          {revised && <input type="range" min="0" max={line.amountCents} step="10000" value={line.proposedCents}
            aria-label={line.owner + " proposal"} aria-valuetext={usd(line.proposedCents)}
            onChange={event => change(amounts.map((x, index) => index === i ? Number(event.target.value) : x))} />}
          <span><small>{line.id} · {usd(line.amountCents)} requested</small>
            {revised ? <button className="rp-toggle"
              onClick={() => change(amounts.map((x, index) => index === i ? (x ? 0 : line.amountCents) : x),
                amounts.every((x, index) => index === i || !x || x === original[index]))}>
              {line.proposedCents ? "Remove" : "Restore"} {line.id}
            </button> : <small>Based on {line.revision}</small>}</span>
        </div>)}
        {revised ? <p className="rp-note">Holding a draft keeps its reservation. Remove one in preview to see what’s still committed, or move the sliders to negotiate a replacement.</p> :
          <button className="rp-primary" onClick={() => setRevised(true)}>Read the client correction →</button>}
      </section>
      <section className="rp-ledger" aria-labelledby="rp-tally" data-over={over}>
        <div className="rp-kicker" id="rp-tally">Finance check · {approval.currentRevision} · {revised ? "10:00" : "08:00"} UTC</div>
        <div role="status" aria-atomic="true">
          <h2>{outcome}</h2>
          <p>{!revised ? "Both drafts fit under the 50% approval. Check the new message before issuing either one."
            : over ? "Hold both drafts. Jo and Sam must defer " + usd(-gap) + " more between them."
            : gap ? "Finance could still propose " + usd(gap) + " of accepted work in this cycle."
              : "The proposal keeps " + usd(plan.proposedCents) + " in this cycle and defers " + usd(plan.deferredCents) + ". Confirm the work before redrafting."}</p>
        </div>
        <figure>
          <figcaption>{testing ? "Open drafts in preview" : "Proposed drafts"} <strong>{usd(plan.proposedCents)}</strong></figcaption>
          <div className="rp-capacity" aria-hidden="true">
            <div style={{width: width(Math.min(plan.proposedCents, capacity))}} />
            <div style={{width: width(Math.max(0, -gap))}} />
            <span className={revised ? "" : "rp-end"} style={{left: width(capacity)}}>{usd(capacity)} limit</span>
          </div>
        </figure>
        <dl>
          <div><dt>Already billed · I-041</dt><dd>{usd(row.netIssuedCents)}</dd></div>
          <div><dt>With {testing ? "open" : "proposed"} drafts</dt><dd>{usd(plan.totalCents)}</dd></div>
          <div><dt>Client sign-off · {approval.currentRevision}</dt><dd>{usd(approval.acceptedCents)}</dd></div>
        </dl>
        {revised && <div className="rp-actions">
          <button className="rp-toggle" onClick={reset}>Reset to A2</button>
          <a href="#finance">{over ? "Check the hold" : "Review Finance memo"} ↓</a>
        </div>}
      </section>
    </div>
    <div id="finance">
      {revised && <FinanceMemo key={amounts.join("-")} plan={plan} scopeChecked={scopeChecked}
        onCheck={() => setScopeChecked(true)} onMatch={() => change(confirmed.map(item => item.cents))} />}
    </div>
    <TechnicalCheck key={String(revised) + amounts.join("-")} revised={revised} amounts={amounts} />
    <footer>
      <span>Professional Service Automation · Fictional USD figures. No invoices change.</span>
      {queueHref === "/case/queue" && <a href="/login">Sign in</a>}
      <a href={guide}>Use your own register locally ↗</a>
    </footer>
  </main>;
}
