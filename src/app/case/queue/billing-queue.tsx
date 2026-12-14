"use client";

import { useState } from "react";
import { reviewRegister, type OrderReview, type ReviewOrder } from "@/lib/billing/review-register";
import register from "./register.json";
import "./queue.css";

const queue = reviewRegister(register);
const names: Record<string, string> = {
  "WD-14": "Warehouse redesign", "RD-07": "Route planning", "LS-22": "Launch support",
};
const briefs: Record<string, { question: string; situation: string }> = {
  "WD-14": {
    question: "Can both drafts go out?",
    situation: "The warehouse client cut its sign-off from 50% to 35% of a $60,000 redesign. Finance already billed $18,000. Compare Prior and Latest to see whether sending both drafts would overbill the client.",
  },
  "RD-07": {
    question: "Has Finance corrected the invoice?",
    situation: "The route planning client reduced its sign-off after Finance billed $16,000. The client wants confirmation today. Check how much of the $1,600 correction appears in the posting record before you reply.",
  },
  "LS-22": {
    question: "Which sign-off applies?",
    situation: "The launch client replaced its approval without changing the percentage. Compare Prior and Latest, then check which record Jo used before Finance sends the draft.",
  },
};
const creditCases: { label: string; credits: NonNullable<ReviewOrder["credits"]> }[] = [
  { label: "No credit", credits: [] },
  { label: "Pending $1,600", credits: [
    { id: "CN-8", invoiceId: "I-105", status: "pending", amountCents: 160000 },
  ] },
  { label: "Posted $600", credits: [
    { id: "CN-8", invoiceId: "I-105", status: "posted", postingId: "P-8", amountCents: 60000 },
    { id: "CN-9", invoiceId: "I-105", status: "pending", amountCents: 100000 },
  ] },
  { label: "Posted $1,600", credits: [
    { id: "CN-8", invoiceId: "I-105", status: "posted", postingId: "P-8", amountCents: 160000 },
  ] },
];

const dollars = new Intl.NumberFormat("en-US", { style: "currency", currency: "USD", maximumFractionDigits: 2, minimumFractionDigits: 0 });
const money = (cents: number) => dollars.format(cents / 100);
const source = "https://github.com/SafetyMP/Professional-Service-Automation/blob/main/";

function nextStep(row: OrderReview): string {
  if (row.pendingCreditCents) {
    return "Ask Finance for the posting record. The pending " + money(row.pendingCreditCents) +
      " leaves the net issued invoice at " + money(row.netIssuedCents) + ".";
  }
  if (row.postedCreditCents && row.reason === "within-limit") {
    return "The net issued invoice fits this sign-off. Check the posting reference with Finance before replying. The record says nothing about a cash refund.";
  }
  if (row.reason === "issued-excess") {
    return "Finance needs to reconcile the issued invoice with the client. Removing drafts alone cannot close this gap.";
  }
  const drafts = row.drafts.filter(d => row.affectedDrafts.includes(d.id)).map(d => d.id + " (" + d.owner + ")").join(", ");
  if (row.reason === "commitment-excess") {
    return "Hold " + drafts + " for review. Ask the owners to reconcile the excess against " + row.currentRevision + ".";
  }
  if (row.reason === "revision-review") {
    return "The amounts fit. Ask the owners of " + drafts + " to confirm the newer sign-off before billing.";
  }
  return "The remaining commitments fit this sign-off. Finance still checks the purchase order and client references before issue.";
}

function headline(row: OrderReview) {
  return row.overcommittedCents ? money(row.overcommittedCents) + " over acceptance"
    : row.availableCents ? money(row.availableCents) + " available" : "Fully committed";
}

function Ledger({ row }: { row: OrderReview }) {
  const scale = Math.max(row.acceptedCents, row.committedCents, 1);
  const width = (value: number) => (100 * value / scale) + "%";
  return <figure className="bq-ledger" aria-label="Signed and committed amounts">
    <div><span>Signed value</span><strong>{money(row.acceptedCents)}</strong></div>
    <div className="bq-bar" aria-hidden="true"><span style={{ width: width(row.acceptedCents) }} /></div>
    <div><span>Total committed</span><strong>{money(row.committedCents)}</strong></div>
    <div className="bq-bar" aria-hidden="true">
      <span style={{ width: width(row.netIssuedCents) }} /><span style={{ width: width(row.reservedCents) }} />
    </div>
    <figcaption><span>{row.postedCreditCents ? "Net issued" : "Issued"} {money(row.netIssuedCents)}</span><span>Open drafts {money(row.reservedCents)}</span></figcaption>
  </figure>;
}

function Review({ order }: { order: ReviewOrder }) {
  const [prior, setPrior] = useState(false);
  const [voids, setVoids] = useState<string[]>([]);
  const [scenario, setScenario] = useState(0);
  const [asReceived] = reviewRegister({ currency: "USD", orders: [order] });
  const revisions = prior ? order.revisions.slice(0, -1) : order.revisions;
  const snapshot = { currency: "USD", orders: [{
    ...order, revisions, drafts: order.drafts.filter(d => !voids.includes(d.id)),
    ...(scenario ? { credits: creditCases[scenario].credits } : {}),
  }] };
  const [row] = reviewRegister(snapshot);
  const preview = prior || voids.length > 0 || scenario !== 0;
  const older = order.revisions[order.revisions.length - 2];
  const latest = order.revisions[order.revisions.length - 1];
  function toggle(id: string) {
    setVoids(ids => ids.includes(id) ? ids.filter(x => x !== id) : [...ids, id]);
  }
  const handoff = {
    synthetic: true, currency: "USD", asReceived, comparison: prior ? "Previous sign-off" : "Latest sign-off",
    simulatedVoids: voids, preview: row, nextOwner: "Project accountant", nextStep: nextStep(row),
  };

  return <article aria-label="Order review">
    <div className="bq-title">
      <div><p className="bq-label">{row.id} · {money(order.contractCents)} contract</p>
        <h2>{names[row.id]}</h2></div>
      <button className="bq-restart" disabled={!preview} onClick={() => { setPrior(false); setVoids([]); setScenario(0); }}>Reset case</button>
    </div>
    <div role="group" className="bq-switch" aria-label="Compare acceptance records">
      <button aria-pressed={prior} onClick={() => setPrior(true)}>Prior · {older.id} · {older.acceptedBps / 100}%</button>
      <button aria-pressed={!prior} onClick={() => setPrior(false)}>Latest · {latest.id} · {latest.acceptedBps / 100}%</button>
    </div>
    {order.id === "RD-07" && <section className="bq-credit" aria-label="Credit evidence">
      <h3>Invoice I-105 · {money(row.issuedCents)} issued</h3>
      <p>Try a different credit file. Each replaces the previous example. Only posted notes reduce the invoice.</p>
      <div role="group" className="bq-switch" aria-label="Credit file">
        {creditCases.map((item, index) => <button key={item.label} aria-pressed={index === scenario}
          onClick={() => setScenario(index)}>{item.label}</button>)}
      </div>
      {row.credits?.map(note => <div className="bq-entry" key={note.id}>
        <span>{note.id} · {note.status === "posted" ? "Posted under " + note.postingId : "Pending"}</span>
        <strong>{money(note.amountCents)}</strong>
      </div>)}
      <div className="bq-entry"><span>Net issued after postings</span><strong>{money(row.netIssuedCents)}</strong></div>
    </section>}
    <div className="bq-result" data-excess={row.overcommittedCents > 0} role="status">
      <div className="bq-label">{preview ? "What-if result" : "As received"} · {row.currentRevision}</div>
      <strong>{headline(row)}</strong>
      <p>{nextStep(row)}</p>
    </div>
    {order.id !== "RD-07" && <section aria-label="Draft reservations" className="bq-drafts">
      <h3>Draft reservations</h3>
      {order.drafts.length ? <p>Simulate a void to release a reservation. The issued balance stays fixed.</p>
        : <p>There are no open drafts. Compare the issued invoice with the selected sign-off.</p>}
      {order.drafts.map(d => {
        const removed = voids.includes(d.id);
        return <div key={d.id} className="bq-draft">
          <div><strong>{d.id}</strong> · {d.owner}<small>Based on {d.revision} · {removed ? "Voided in preview" : d.revision === row.currentRevision ? "Current" : "Earlier sign-off"}</small></div>
          <strong>{removed ? <s>{money(d.amountCents)}</s> : money(d.amountCents)}</strong>
          <button onClick={() => toggle(d.id)} aria-label={(removed ? "Restore " : "Void ") + d.id}>{removed ? "Restore" : "Void"} {d.id}</button>
        </div>;
      })}
    </section>}
    <Ledger row={row} />
    <details>
      <summary>Sign-off history &amp; issued invoices</summary>
      <p>All times UTC. Compare sign-offs against the same invoice register. Each newer record replaces the one before it.</p>
      {asReceived.revisions.map(r => <div className="bq-entry" key={r.id}>
        <span>{r.id} · {r.recordedAt.slice(0, 10)} {r.recordedAt.slice(11, 16)}{r.id === row.currentRevision ? " · Selected" : ""}</span>
        <strong>{r.acceptedBps / 100}% · {money(r.acceptedCents)}</strong>
      </div>)}
      {order.issued.map(inv => <div className="bq-entry" key={inv.id}>
        <span>{inv.id} · Issued</span><strong>{money(inv.amountCents)}</strong>
      </div>)}
    </details>
    <div className="bq-export">
      <a download={row.id + "-review.json"} href={"data:application/json;charset=utf-8," + encodeURIComponent(JSON.stringify(handoff, null, 2))}>Download review ↓</a>
      {order.id === "RD-07" ? <>
        <a download="RD-07-register.json" href={"data:application/json;charset=utf-8," + encodeURIComponent(JSON.stringify(snapshot, null, 2))}>Download register</a>
        <span>The review keeps the original and preview. The register replays the selected example in the local tool.</span>
      </> : <span>Original record and simulation · JSON</span>}
    </div>
  </article>;
}

export function BillingQueue({ previousHref, initialOrder }: { previousHref: string; initialOrder?: string | null }) {
  const [selected, setSelected] = useState(queue.find(r => r.id === initialOrder)?.id ?? queue[0].id);
  function select(id: string) {
    setSelected(id);
    if (initialOrder !== undefined && location.protocol !== "file:") {
      const url = new URL(location.href);
      url.searchParams.set("order", id);
      history.replaceState(null, "", url);
    }
  }
  const order = register.orders.find(o => o.id === selected) ?? register.orders[0];
  return <main className="bq">
    <nav aria-label="Billing cases"><div><strong>Project accounting</strong>
      <button onClick={() => select("RD-07")}>Credit note case</button>
      <a href={previousHref}>Single-draft case ↗</a></div></nav>
    <div className="bq-body">
      <header data-case-opening="psa">
        <p className="bq-label">Friday billing review · Synthetic records</p>
        <h1>{briefs[order.id].question}</h1>
        <p><strong>You’re the project accountant.</strong> {briefs[order.id].situation}</p>
      </header>
      <div className="bq-layout">
        <aside>
          <h2>Exception queue</h2>
          <p>As received · July 31, 2026</p>
          <div className="bq-orders">
            {queue.map(r => <button key={r.id} aria-pressed={selected === r.id} onClick={() => select(r.id)}>
              <span className="bq-label">{r.id}</span><strong>{names[r.id]}</strong>
              <span>{r.overcommittedCents ? headline(r) : "Sign-off changed"}</span>
            </button>)}
          </div>
          <label className="bq-mobile">Order
            <select value={selected} onChange={e => select(e.target.value)}>
              {queue.map(r => <option key={r.id} value={r.id}>{r.id} · {names[r.id]}</option>)}
            </select>
          </label>
          <p className="bq-help">Switching orders resets your preview. No invoices are changed.</p>
        </aside>
        <Review key={order.id} order={order} />
      </div>
      <footer>
        <a href={initialOrder === undefined ? "/case/plan" : "./index.html"}>Split the billing requests</a>
        <a href={source + "docs/guides/exception-queue.md"}>Import guide</a>
        <a href={source + "src/app/case/queue/register.json"}>Example register</a>
        <a href={source + "lib/billing/review-register.ts"}>Calculation</a>
      </footer>
    </div>
  </main>;
}
