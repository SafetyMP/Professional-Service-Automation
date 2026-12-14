"use client";

import { useState } from "react";
import { reviewRegister, type OrderReview, type ReviewOrder } from "@/lib/billing/review-register";
import register from "./register.json";
import { readSplit, withSplit, WorksheetNav } from "../plan/worksheet";
import "./queue.css";

const queue = reviewRegister(register);
const names: Record<string, string> = {
  "WD-14": "Warehouse redesign", "RD-07": "Route planning", "LS-22": "Launch support",
};
const briefs: Record<string, { question: string; situation: string }> = {
  "WD-14": {
    question: "Can both drafts go out?",
    situation: "The warehouse client cut approval from 50% to 35%. Finance already billed $18,000. Try removing the larger draft. Does the smaller one still fit?",
  },
  "RD-07": {
    question: "Has Finance corrected the invoice?",
    situation: "The route planning client cut approval after a $16,000 invoice. Before you promise a $1,600 correction, check how much Finance actually posted.",
  },
  "LS-22": {
    question: "Which sign-off applies?",
    situation: "The launch client changed the approval record but kept the same percentage. Compare both records to see which one Jo used.",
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
  return "The remaining commitments fit. The project lead confirms the scope and Finance checks the purchase order before issue.";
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
  const [reviewOpen, setReviewOpen] = useState(false);

  return <article className="rp-desk" aria-label="Order review">
    <section className="rp-edit" aria-labelledby="record">
      <div className="bq-title">
        <h2 id="record">{names[row.id]}</h2>
        <button className="bq-restart" disabled={!preview}
          onClick={() => { setPrior(false); setVoids([]); setScenario(0); }}>Reset case</button>
      </div>
      <div role="group" className="rp-options" aria-label="Compare acceptance records">
        <button aria-pressed={prior} onClick={() => setPrior(true)}>Prior · {older.id} · {older.acceptedBps / 100}%</button>
        <button aria-pressed={!prior} onClick={() => setPrior(false)}>Latest · {latest.id} · {latest.acceptedBps / 100}%</button>
      </div>
      <a className="rp-live" href="#rp-tally" data-over={row.overcommittedCents > 0}>{headline(row)} · Finance check ↓</a>
      {order.id === "RD-07" && <section className="bq-credit" aria-label="Credit evidence">
        <h3>Invoice I-105 · {money(row.issuedCents)} issued</h3>
        <p>Try a different credit file. Each replaces the previous example. Only posted notes reduce the invoice.</p>
        <div role="group" className="rp-options" aria-label="Credit file">
          {creditCases.map((item, index) => <button key={item.label} aria-pressed={index === scenario}
            onClick={() => setScenario(index)}>{item.label}</button>)}
        </div>
        {row.credits?.map(note => <div className="bq-entry" key={note.id}>
          <span>{note.id} · {note.status === "posted" ? "Posted under " + note.postingId : "Pending"}</span>
          <strong>{money(note.amountCents)}</strong>
        </div>)}
        <div className="bq-entry"><span>Net issued after postings</span><strong>{money(row.netIssuedCents)}</strong></div>
      </section>}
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
    </section>
    <section className="rp-ledger" aria-labelledby="rp-tally" data-over={row.overcommittedCents > 0}>
      <div className="rp-kicker" id="rp-tally">Finance check · {preview ? "Preview" : "As received"} · {row.currentRevision}</div>
      <div className="bq-result" role="status" aria-atomic="true">
        <h2>{headline(row)}</h2>
        <p>{nextStep(row)}</p>
      </div>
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
      <button className="rp-primary" aria-expanded={reviewOpen}
        onClick={() => setReviewOpen(!reviewOpen)}>{reviewOpen ? "Close" : "Review"} accountant’s note</button>
      {reviewOpen && <section className="bq-note" aria-label="Accountant’s note" aria-live="polite">
        <h3>{row.id} · {prior ? "Prior" : "Latest"} sign-off {row.currentRevision}</h3>
        <p>As received · {asReceived.currentRevision} · {money(asReceived.committedCents)} committed · {headline(asReceived)}</p>
        <p>Preview · {money(row.committedCents)} committed · {headline(row)}</p>
        {voids.length > 0 && <p>Removed in preview · {voids.join(", ")}</p>}
        {row.drafts.map(draft => <p key={draft.id}>{draft.owner} · {draft.id} still reserves {money(draft.amountCents)} under {draft.revision}.</p>)}
        {row.id === "RD-07" && <>
          <p>I-105 · {money(row.postedCreditCents)} posted · {money(row.pendingCreditCents)} pending · {money(row.netIssuedCents)} net.</p>
          {row.credits?.map(note => <p key={note.id}>{note.id} · {money(note.amountCents)} · {note.status === "posted" ? note.postingId : "awaiting posting"}</p>)}
        </>}
        <p><strong>Next step · </strong>{nextStep(row)}</p>
      </section>}
    </section>
  </article>;
}

export function BillingQueue({ initialOrder, planHref, split }: {
  initialOrder: string | null; planHref: string; split: string | null;
}) {
  const order = register.orders.find(o => o.id === initialOrder) ?? register.orders[0];
  const amounts = readSplit(split);
  return <main className="rp bq">
    <WorksheetNav href={split ? withSplit(planHref, amounts) : planHref} registerOpen />
    <header data-case-opening="psa">
      <p className="rp-kicker">Register · {order.id} · {money(order.contractCents)} contract · Simulation</p>
      <h1>{briefs[order.id].question}</h1>
      <p><strong>You’re the project accountant.</strong> {briefs[order.id].situation}</p>
    </header>
    <div className="bq-tabs" role="group" aria-label="Orders as received">
      {queue.map(r => <a key={r.id} href={split ? withSplit("?order=" + r.id, amounts) : "?order=" + r.id}
        aria-current={order.id === r.id ? "page" : undefined}>
        <strong>{r.id}</strong> {r.id === "RD-07" ? "Credit note" : r.id === "WD-14" ? "Drafts" : "Sign-off"}
        <small>Original · {r.overcommittedCents ? headline(r) : "Sign-off changed"}</small>
      </a>)}
    </div>
    <Review key={order.id} order={order} />
    <footer>
      <span>Original records · July 31, 2026. Changing orders resets the preview. No invoices change.</span>
      <a href={source + "docs/guides/exception-queue.md"}>Import guide ↗</a>
      <a href={source + "lib/billing/review-register.ts"}>Calculation ↗</a>
    </footer>
  </main>;
}
