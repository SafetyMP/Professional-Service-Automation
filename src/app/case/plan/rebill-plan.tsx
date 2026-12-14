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
  { label: "Send both drafts", reason: "Keep the automatic run. Reconcile changes afterward.", amounts: original },
  { label: "Hold both drafts", reason: "Skip this order until both teams can review it next cycle.", amounts: [0, 0] },
  { label: "Review together", reason: "Bring both leads into Finance before the bills go out.", amounts: [180000, 120000] },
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

function ClientView({ plan, scopeChecked }: { plan: Plan; scopeChecked: boolean }) {
  const excess = plan.lines.reduce((sum, line, i) => sum + Math.max(0, line.proposedCents - confirmed[i].cents), 0);
  const separate = plan.lines.every(line => line.proposedCents === line.amountCents);
  if (separate) return <>
    <h2>Client disputes {usd(plan.overCents)}</h2>
    <blockquote>“Your two bills add up to {usd(plan.proposedCents)}. We cleared {usd(headroom)}. Can you send a correction?”</blockquote>
    <p>The bill is {usd(plan.overCents)} over the revised approval. The client catches the error and Finance must reopen the work with both leads.</p>
  </>;
  if (!plan.proposedCents) return <>
    <h2>{usd(headroom)} waits another cycle</h2>
    <blockquote>“We haven’t received a bill. Are you still planning to charge us for the work we approved?”</blockquote>
    <p>No disputed charge. All {usd(headroom)} of accepted work would miss Friday’s bill.</p>
  </>;
  return <>
    <h2>{usd(plan.proposedCents)} under review</h2>
    <blockquote>“Please show the drawings and the receiving plan separately on our order.”</blockquote>
    <p>{plan.overCents ? "Finance catches " + usd(plan.overCents) + " above the client’s limit before sending."
      : !scopeChecked ? "The shared worksheet checks both drafts against one limit. Ask the leads which work the client accepted."
      : excess ? "The shared worksheet reveals " + usd(excess) + " assigned to work the client has yet to approve."
      : "Both amounts are supported. Check the signed order before asking Finance to issue the bill."}</p>
  </>;
}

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
      {reviewed && matches && <p><strong>What the client would see</strong> · {buyerReference} · {plan.lines.map((line, i) =>
        line.proposedCents ? confirmed[i].work + " " + usd(line.proposedCents) : null).filter(Boolean).join(" + ")}.
        New charges {usd(plan.proposedCents)}. {usd(plan.unusedCents)} of accepted work left for another cycle.</p>}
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
  const [sheet, setSheet] = useState<"total" | "work" | null>(null);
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
    <h3>Would your current spreadsheet be enough?</h3>
    <p>Suppose Jo bills $1,800 and Sam bills $1,200 again next Friday. What does your team check before sending?</p>
    <div className="rp-options">
      <button aria-pressed={sheet === "total"} onClick={() => setSheet("total")}>Combined total only</button>
      <button aria-pressed={sheet === "work"} onClick={() => setSheet("work")}>Total, work and order</button>
    </div>
    <div aria-live="polite">
      {sheet === "total" && <p><strong>The $100 error gets through.</strong> Put both leads in the review before billing.
        Compare a revised worksheet with this shared register on the same corrected orders. Count disputed amounts, accepted work delayed and time to agree.</p>}
      {sheet === "work" && <p><strong>Your team can already catch the $100 error.</strong> Keep the spreadsheet if it also
        catches new approvals across projects with less effort. Include time spent assembling the records.</p>}
    </div>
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
  const gap = plan.unusedCents - plan.overCents;
  const capacity = headroom;
  const over = gap < 0;
  const mismatch = scopeChecked && plan.lines.find((line, i) => line.proposedCents > confirmed[i].cents);
  const outcome = over ? usd(-gap) + " over" : mismatch ? "Scope mismatch"
    : gap ? usd(gap) + " " + (testing ? "available" : "unused") : "Total fits";
  const width = (cents: number) => (cents * 100 / Math.max(row.reservedCents, capacity)) + "%";
  function change(next: number[], reservations = false) {
    setTesting(reservations);
    setAmounts(next);
  }
  function focusOnPhone(id: string) {
    if (window.matchMedia("(max-width: 790px)").matches) {
      requestAnimationFrame(() => document.getElementById(id)?.focus());
    }
  }
  function reset() {
    setRevised(false);
    setScopeChecked(false);
    change(original, true);
    focusOnPhone("rp-choice");
  }

  return <main className="rp" id="worksheet">
    <WorksheetNav href={revised ? withSplit(queueHref, amounts) : queueHref} />
    <header data-case-opening="psa">
      <p className="rp-kicker">Warehouse redesign · Fictional case</p>
      <h1>Who catches a bad bill first?</h1>
      <p>You run Finance at a consulting firm. Jo wants to bill {usd(original[0])} for drawings and Sam wants {usd(original[1])} for a receiving plan.
        They bill separately against one approval. Their invoices go out automatically at 11:00.</p>
    </header>
    <div className="rp-call">
      <strong>10:00 · Client</strong>
      {revised ? <span>“We’ve approved {usd(row.acceptedCents)} so far. You’ve already billed {usd(row.netIssuedCents)}.
        That leaves <b>{usd(headroom)} for both teams combined.</b>”</span>
        : <span>“We need to change the amount we approved for the warehouse. Can you still update our bill?”</span>}
    </div>
    <div className="rp-desk rp-decision">
      <section className="rp-edit" aria-labelledby="rp-choice">
        <h2 id="rp-choice" tabIndex={-1}>How will you handle the call?</h2>
        <div role="group" aria-label="Compare billing plans" className="rp-routes">
          {outcomes.map(option => <button key={option.label}
            aria-pressed={revised && option.amounts.every((amount, i) => amount === amounts[i])}
            onClick={() => {
              setRevised(true);
              setScopeChecked(false);
              change(option.amounts, option.amounts === original);
              focusOnPhone("rp-reply");
            }}><strong>{option.label}</strong><span>{option.reason}</span></button>)}
        </div>
      </section>
      <section id="rp-reply" className="rp-ledger rp-reply" aria-label="Client perspective" tabIndex={-1}>
        <div className="rp-kicker">{revised ? "11:00 · Simulated client response" : "08:00 · Before the call"}</div>
        {!revised ? <>
          <div role="status">
            <h2>{usd(prior.availableCents)} left</h2>
            <p>At 08:00, both drafts would fit with <strong>{usd(prior.availableCents)} left after billing both teams.</strong> The client can still change that approval.</p>
          </div>
          <dl>
            <div><dt>Approved this morning</dt><dd>{usd(prior.acceptedCents)}</dd></div>
            <div><dt>Already billed</dt><dd>−{usd(prior.netIssuedCents)}</dd></div>
            <div><dt>Jo and Sam’s drafts</dt><dd>−{usd(prior.reservedCents)}</dd></div>
          </dl>
          <ReviewTiming capacity={prior.acceptedCents - prior.netIssuedCents} amounts={amounts} />
        </> : <>
          <div aria-live="polite"><ClientView plan={plan} scopeChecked={scopeChecked} /></div>
          <a className="rp-next" href={over || !plan.proposedCents ? "#rp-requests" : "#finance"}>
            {over || !plan.proposedCents ? "Rework the two drafts" : "Check the work with both leads"} ↓
          </a>
          <div className="rp-actions">
            <a href="#rp-choice">Try another choice ↑</a>
            <button className="rp-toggle" onClick={reset}>Replay the morning</button>
          </div>
        </>}
      </section>
    </div>
    {revised && <>
      <div className="rp-desk">
        <section className="rp-edit" aria-labelledby="rp-requests">
          <div className="rp-kicker">WD-14 · Replacement preview</div>
          <h2 id="rp-requests">Revise the requests</h2>
          {outcomes[2].amounts.every((amount, index) => amount === amounts[index]) &&
            <p className="rp-note">The first proposal divides {usd(headroom)} in the same proportions as the two original requests.</p>}
          <a className="rp-live" href="#rp-tally" data-over={over || Boolean(mismatch)}>{outcome} · See Finance check ↓</a>
          {plan.lines.map((line, i) => <div className="rp-line" key={line.id}>
            <span><b>{line.owner} <small>· Project lead</small></b><strong>{usd(line.proposedCents)}</strong></span>
            <input type="range" min="0" max={line.amountCents} step="10000" value={line.proposedCents}
              aria-label={line.owner + " proposal"} aria-valuetext={usd(line.proposedCents)}
              onChange={event => change(amounts.map((x, index) => index === i ? Number(event.target.value) : x))} />
            <span><small>{line.id} · {usd(line.amountCents)} requested</small>
              <button className="rp-toggle"
                onClick={() => change(amounts.map((x, index) => index === i ? (x ? 0 : line.amountCents) : x),
                  amounts.every((x, index) => index === i || !x || x === original[index]))}>
                {line.proposedCents ? "Remove" : "Restore"} {line.id}
              </button></span>
            {scopeChecked && <span className={line.proposedCents > confirmed[i].cents ? "rp-flag" : "rp-scope"}>
              {scopeDelta(line.proposedCents, i)}
            </span>}
          </div>)}
          <p className="rp-note">Move the sliders to negotiate a replacement. Holding an original draft keeps its amount reserved until Finance changes it.</p>
        </section>
        <section className="rp-ledger" aria-labelledby="rp-tally" data-over={over || Boolean(mismatch)}>
          <div className="rp-kicker" id="rp-tally">Finance check · {row.currentRevision} · 10:00 UTC</div>
          <div role="status" aria-atomic="true">
            <h2>{outcome}</h2>
            <p>{over ? "Hold both drafts. Jo and Sam must defer " + usd(-gap) + " more between them."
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
              <span style={{left: width(capacity)}}>{usd(capacity)} limit</span>
            </div>
          </figure>
          <dl>
            <div><dt>Already billed · I-041</dt><dd>{usd(row.netIssuedCents)}</dd></div>
            <div><dt>With {testing ? "open" : "proposed"} drafts</dt><dd>{usd(plan.totalCents)}</dd></div>
            <div><dt>Client sign-off · {row.currentRevision}</dt><dd>{usd(row.acceptedCents)}</dd></div>
          </dl>
          <p className="rp-note">The client changed approval from 50% to 35% of the {usd(row.contractCents)} contract.</p>
          <div className="rp-actions">
            <a href="#rp-choice">Change your decision ↑</a>
            <a href="#finance">{over ? "Check the hold" : "Review Finance memo"} ↓</a>
          </div>
          <ReviewTiming capacity={capacity} amounts={amounts} />
        </section>
      </div>
      <div id="finance">
        <FinanceMemo key={String(scopeChecked) + amounts.join("-")} plan={plan} scopeChecked={scopeChecked}
          onCheck={() => setScopeChecked(true)} onMatch={() => change(confirmed.map(item => item.cents))} />
      </div>
    </>}
    <TechnicalCheck key={String(revised) + amounts.join("-")} revised={revised} amounts={amounts} />
    <footer>
      <span>Professional Service Automation · Fictional USD figures. No invoices change.</span>
      {queueHref === "/case/queue" && <a href="/login">Sign in</a>}
      <a href={guide}>Use your own register locally ↗</a>
    </footer>
  </main>;
}
