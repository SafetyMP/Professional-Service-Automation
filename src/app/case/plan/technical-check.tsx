"use client";

import { useState, type MouseEvent } from "react";
import { reviewRegister } from "@/lib/billing/review-register";
import { billingRepo, billingSource } from "../billing-source";
import register from "../queue/register.json";
import { ProjectWeek } from "./project-week";
import { practice } from "./practice";

const warehouse = register.orders[0];
const price = new Intl.NumberFormat("en-US", { currency: "USD", style: "currency" });
const usd = (amount: number) => price.format(amount / 100);

function Source({ file, label }: { file?: string; label: string }) {
  return <a href={file ? billingSource + file : billingRepo} target="_blank" rel="noopener noreferrer">{label} ↗</a>;
}

export function TechnicalCheck({ revised, amounts }: { revised: boolean; amounts: number[] }) {
  const revisions = revised ? warehouse.revisions : warehouse.revisions.slice(0, -1);
  const current = revisions[revisions.length - 1];
  const [run, setRun] = useState(0);
  const [bps, setBps] = useState(current.acceptedBps);
  const [result] = reviewRegister({ currency: "USD", orders: [{
    ...warehouse,
    revisions: revisions.map(r => r.id === current.id ? { ...r, acceptedBps: bps } : r),
    drafts: warehouse.drafts.map((d, i) => ({ ...d, revision: current.id, amountCents: amounts[i] }))
      .filter(d => d.amountCents > 0),
  }] });
  function restore(event: MouseEvent<HTMLAnchorElement>) {
    setBps(current.acceptedBps);
    setRun(value => value + 1);
    event.currentTarget.closest("details")?.removeAttribute("open");
  }
  return <details id="technical-title" className="rp-memo rp-technical">
    <summary>Technical · Register calculation</summary>
    <div className="rp-week-nav">
      <a href="#worksheet" onClick={restore}>Back to Friday ↑</a>
      <a href="#register-check">Approval boundary ↓</a>
      <a href="#practice">Explore all {practice.length} application areas ↓</a>
    </div>
    <ProjectWeek key={run} />
    <h2 id="register-check">Test the approval boundary</h2>
    <p>{revised ? "After the client call." : "Before the call, at 08:00."} Replay the current amounts as replacement drafts under {current.id}. Move the approval by one basis point
      (0.01 percentage points) to see where the plan stops fitting. This test leaves the worksheet unchanged.</p>
    <div className="rp-lines">
      <div>
        <label htmlFor="basis"><strong>Approval in basis points</strong> · {bps} ({(bps / 100).toFixed(2)}%)</label>
        <input id="basis" type="range" min={0} max={10000} step={1} value={bps}
          onChange={e => setBps(Number(e.target.value))} />
        <div className="rp-options">
          <button onClick={() => setBps(Math.max(0, bps - 1))} disabled={!bps}>−1 bp</button>
          <button onClick={() => setBps(Math.min(10000, bps + 1))} disabled={bps === 10000}>+1 bp</button>
        </div>
      </div>
      <div aria-live="polite" data-testid="technical-evidence">
        <span>Accepted · {usd(warehouse.contractCents)} × {bps} ÷ 10,000 = {usd(result.acceptedCents)}</span>
        <span>Issued {usd(result.netIssuedCents)} + drafts {usd(result.reservedCents)} = {usd(result.committedCents)}</span>
        <b>{result.overcommittedCents ? usd(result.overcommittedCents) + " over the limit"
          : result.availableCents ? usd(result.availableCents) + " available" : "Exact fit"}</b>
      </div>
    </div>
    <section aria-labelledby="source-trace" className="rp-source">
      <header>
        <h3 id="source-trace">Trace the calculation</h3>
        <Source label="Professional-Service-Automation on GitHub" />
      </header>
      <div className="rp-output" aria-live="polite">
        <code>{warehouse.id} / {current.id} · acceptedBps = {bps}</code>
        <strong>{result.reason}</strong>
        <code>overcommittedCents = {result.overcommittedCents}</code>
        <code>availableCents = {result.availableCents}</code>
      </div>
      <p><Source file="src/app/case/plan/technical-check.tsx" label="TechnicalCheck" /> copies the
        {" "}<Source file="src/app/case/queue/register.json" label="register.json fixture" /> and assigns positive
        replacement drafts to {current.id}. Only this copy receives the slider value.</p>
      <p><Source file="lib/billing/review-register.ts#L57-L116" label="reviewRegister → assess" /> rounds accepted
        value to cents via <Source file="lib/billing/progress-earned.generated.ts" label="earnedProgressCents" />.
        Issued amounts above approval take precedence over an excess caused by open drafts.</p>
      <p><Source file="tests/review-register.test.ts#L133-L145" label="review-register.test.ts" /> checks both sides
        of 3,500 bp with $3,000 in replacement drafts. One step changes approval by $6.</p>
      <p><strong>Connected app only.</strong> <Source file="lib/billing/service.ts#L422-L490" label="generateContractDraftInvoice" /> reads
        stored invoice totals before creating a draft. This replay makes no database writes and cannot verify delivery or payment.</p>
    </section>
    <PracticeExplorer />
    <a href="#worksheet" onClick={restore}>Restore approval and return to the plan ↑</a>
  </details>;
}

function PracticeExplorer() {
  const [index, setIndex] = useState(0);
  const [choice, setChoice] = useState(0);
  const area = practice[index];
  const result = area.examples[choice][1];
  const selectArea = (next: number) => {
    setIndex((next + practice.length) % practice.length);
    setChoice(0);
  };
  return <section id="practice" tabIndex={-1} aria-labelledby="practice-title">
    <div className="rp-practice-nav">
      <h2 id="practice-title">Explore the application</h2>
      <label htmlFor="practice-area">Area {index + 1} of {practice.length}</label>
      <select id="practice-area" value={index} onChange={event => selectArea(Number(event.target.value))}>
        {practice.map(({ title }, i) => <option key={title} value={i}>{title}</option>)}
      </select>
      <div className="rp-options">
        <button onClick={() => selectArea(index - 1)}>← Previous area</button>
        <button onClick={() => selectArea(index + 1)}>Next area →</button>
      </div>
      <p>Independent examples use fictional data. Your approval and Friday plan stay unchanged.</p>
    </div>
    <div className="rp-practice-case">
      <span className="rp-kicker">{typeof result === "function" ? "Rule running in this browser" : "Illustration only · Connected app"}</span>
      <h3 aria-live="polite">{area.question}</h3>
      <p>{area.overview}</p>
      <div className="rp-options" role="group" aria-label="Compare examples">
        {area.examples.map(([label], i) => <button type="button" key={label}
          aria-pressed={choice === i} onClick={() => setChoice(i)}>{label}</button>)}
      </div>
      <div aria-live="polite" className="rp-practice-result">{typeof result === "function" ? result() : result}</div>
      <p><strong>Verify locally. </strong>{area.verify}</p>
      <div className="rp-evidence"><strong>Code</strong>
        {area.code.map(([label, file]) => <Source key={file} file={file} label={label} />)}
      </div>
      <div className="rp-evidence"><strong>Checks</strong>
        {area.checks.map(([label, file]) => <Source key={file} file={file} label={label} />)}
      </div>
    </div>
  </section>;
}
