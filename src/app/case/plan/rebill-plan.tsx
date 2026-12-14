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
function scopeDelta(amount: number, index: number) {
  const difference = amount - confirmed[index].cents;
  if (difference > 0) return usd(difference) + " above confirmed work";
  if (difference < 0) return usd(-difference) + " of confirmed work deferred";
  return "Matches confirmed work";
}

// Use the same signed order and copied reference as the single-draft exercise.
const buyerReference = "PO-481";
const copiedReference = "PO-418";

function ReferenceCheck({ plan }: { plan: Plan }) {
  const [reference, setReference] = useState<string | null>(null);
  const [reviewed, setReviewed] = useState(false);
  const matches = reference === buyerReference;
  function check(value: string) {
    setReference(value);
    setReviewed(false);
  }
  return <section className="rp-reference" aria-label="Order reference">
    <h3>Which reference goes on the replacement?</h3>
    <p>Client payables matches work to the signed purchase order <strong>{buyerReference}</strong>.
      The old draft carries <strong>{copiedReference}</strong>. Pick the source Finance should use.</p>
    <div className="rp-options">
      <button aria-pressed={reference === copiedReference} onClick={() => check(copiedReference)}>Copy draft · {copiedReference}</button>
      <button aria-pressed={matches} onClick={() => check(buyerReference)}>Use signed order · {buyerReference}</button>
    </div>
    <div aria-live="polite">
      {reference && !matches && <p className="rp-flag">Reference mismatch. Hold the handoff. The delivery manager must reconcile {reference} with {buyerReference} before Finance redrafts.</p>}
      {matches && !reviewed && <p>The reference matches the signed order. Review what Finance would receive.</p>}
      {reviewed && matches && <p><strong>Finance handoff · {reference}</strong> · WD-14 / A3.
        Replace the original drafts with {plan.lines.map(line => line.owner + " " + usd(line.proposedCents)).join(" and ")}.
        Defer {usd(plan.deferredCents)}. Finance must authorize any issue. No invoices or messages were sent.</p>}
    </div>
    {matches && !reviewed && <button className="rp-primary" onClick={() => setReviewed(true)}>Preview Finance handoff</button>}
  </section>;
}

function ReviewTiming({ capacity, amounts }: { capacity: number; amounts: number[] }) {
  return <details className="rp-timing">
    <summary>What would each lead see alone?</summary>
    <p>Each lead starts with the same {usd(capacity)} after the issued invoice.
      Checking drafts separately leaves the other team’s request out.</p>
    <dl>
      {warehouse.drafts.map((draft, index) => {
        const difference = capacity - amounts[index];
        return <div key={draft.id}>
          <dt>{draft.owner} alone</dt>
          <dd>{usd(Math.abs(difference))} {difference < 0 ? "over" : "left"}</dd>
        </div>;
      })}
    </dl>
    <p>Finance counts both against one approval. The two balances above cannot be added.</p>
  </details>;
}

// A single dollar of spare capacity on Jo’s work cannot substantiate a dollar
// of unconfirmed work on Sam’s. Compare the two directions before netting.
function ControllerReview({ plan }: { plan: Plan }) {
  const rows = [
    { name: "Bill both drafts", amounts: original },
    { name: "Bill nothing", amounts: [0, 0] },
    { name: "Your proposal", amounts: plan.lines.map(line => line.proposedCents) },
  ];
  return <section className="rp-reference rp-review" aria-labelledby="controller-review">
    <h3 id="controller-review">What does the shared review change?</h3>
    <p>Compare what each choice would put on the bill with the work each lead confirmed. One team’s unused approval cannot cover the other team’s extra charge.</p>
    <table>
      <thead><tr><th scope="col">Friday’s choice</th><th scope="col">Unsupported charges</th><th scope="col">Accepted work deferred</th></tr></thead>
      <tbody>{rows.map(({ name, amounts }) => {
        const differences = amounts.map((amount, i) => amount - confirmed[i].cents);
        return <tr key={name}>
          <th scope="row">{name}</th>
          <td>{usd(differences.reduce((sum, n) => sum + Math.max(0, n), 0))}</td>
          <td>{usd(differences.reduce((sum, n) => sum + Math.max(0, -n), 0))}</td>
        </tr>;
      })}</tbody>
    </table>
    <p><strong>Should the controller change Friday close?</strong> Replay the same corrections with the usual spreadsheet and with a joint review before billing.
      Compare disputed charges, accepted work delayed and minutes to agree. Keep the spreadsheet if it catches the same issues with less effort.</p>
    <a href="https://github.com/SafetyMP/SafetyMP/blob/main/docs/lessons/psa.md" target="_blank" rel="noopener noreferrer">SafetyMP · Why two project leads need one view of the client’s approval ↗</a>
  </section>;
}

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
        {scopeChecked && <>
          <strong>{confirmed[i].work} · {usd(confirmed[i].cents)} confirmed</strong>
          <span className={line.proposedCents > confirmed[i].cents ? "rp-flag" : ""}>{scopeDelta(line.proposedCents, i)}</span>
        </>}
      </div>)}
    </div>
    <div aria-live="polite">
      {over ? <p>The proposal exceeds A3 by {usd(plan.overCents)}. Adjust either lead’s amount before Finance can proceed.</p>
        : !scopeChecked ? <p>The client accepted 35% overall. Ask the leads how much of that covers each deliverable.</p>
          : mismatch ? <p>{mismatch.owner} requested more than the client accepted for that work. Finance needs a revised split.</p>
            : action === "held" ? <p>Holding leaves both reservations in place. The original register is still {usd(row.overcommittedCents)} over A3.</p>
              : action === "replaced" ? <p>Replacing both drafts would bring commitments to {usd(plan.totalCents)}, leaving {usd(plan.unusedCents)} available. {plan.proposedCents ? "Check the order reference before handoff." : "No replacement bill is needed."} Nothing was sent.</p>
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
    {action === "replaced" && plan.proposedCents > 0 && <ReferenceCheck plan={plan} />}
    {scopeChecked && <ControllerReview plan={plan} />}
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
  const mismatch = scopeChecked && plan.lines.find((line, i) => line.proposedCents > confirmed[i].cents);
  const outcome = over ? usd(-gap) + " over" : mismatch ? "Scope mismatch"
    : gap ? usd(gap) + " " + (testing ? "available" : "unused") : "Total fits";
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
      <p>Jo and Sam draft separately against one client approval. You’re the project accountant.
        {revised ? <> The client cut sign-off from <s>50%</s> to <ins>35%</ins> of {usd(row.contractCents)}.
          With {usd(row.netIssuedCents)} already billed, <strong>only {usd(headroom)} remains.</strong></>
          : <> If Finance first compares their requests after billing, the client may have to challenge the bill. <strong>Check them together before Friday’s invoices go out.</strong></>}</p>
    </header>
    <div className="rp-desk">
      <section className="rp-edit" aria-labelledby="rp-requests">
        <h2 id="rp-requests">{revised ? "Revise the requests" : "Friday’s billing run"}</h2>
        {revised && <div role="group" aria-label="Compare billing plans" className="rp-options">
          {outcomes.map(option => <button key={option.label}
            aria-pressed={option.amounts.every((amount, i) => amount === amounts[i])}
            onClick={() => change(option.amounts)}>{option.label}</button>)}
        </div>}
        <a className="rp-live" href="#rp-tally" data-over={over || Boolean(mismatch)}>{outcome} · See Finance check ↓</a>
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
          {scopeChecked && <span className={line.proposedCents > confirmed[i].cents ? "rp-flag" : "rp-scope"}>
            {scopeDelta(line.proposedCents, i)}
          </span>}
        </div>)}
        {revised ? <p className="rp-note">Holding a draft keeps its reservation. Remove one in preview to see what’s still committed, or move the sliders to negotiate a replacement.</p> :
          <button className="rp-primary" onClick={() => setRevised(true)}>Read the client correction →</button>}
      </section>
      <section className="rp-ledger" aria-labelledby="rp-tally" data-over={over || Boolean(mismatch)}>
        <div className="rp-kicker" id="rp-tally">Finance check · {approval.currentRevision} · {revised ? "10:00" : "08:00"} UTC</div>
        <div role="status" aria-atomic="true">
          <h2>{outcome}</h2>
          <p>{!revised ? "The client accepted 50% of the $60,000 contract. Both drafts fit. A new message just arrived from the client."
            : over ? "Hold both drafts. Jo and Sam must defer " + usd(-gap) + " more between them."
            : mismatch ? "The total fits, but " + mismatch.owner + " exceeds the confirmed scope. Revise that amount before handoff."
            : gap ? "Finance could still propose " + usd(gap) + " of accepted work in this cycle."
            : scopeChecked ? "Both leads confirm the work. Finance can compare the replacement with the signed purchase order."
              : "The total fits the client limit. Check each lead’s scope in the Finance memo before redrafting."}</p>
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
        <ReviewTiming capacity={capacity} amounts={amounts} />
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
