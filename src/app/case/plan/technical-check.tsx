"use client";

import { useState } from "react";
import { reviewRegister } from "@/lib/billing/review-register";
import register from "../queue/register.json";

const warehouse = register.orders[0];
const price = new Intl.NumberFormat("en-US", { currency: "USD", style: "currency" });
const usd = (amount: number) => price.format(amount / 100);

export function TechnicalCheck({ revised, amounts }: { revised: boolean; amounts: number[] }) {
  const revisions = revised ? warehouse.revisions : warehouse.revisions.slice(0, -1);
  const current = revisions[revisions.length - 1];
  const [bps, setBps] = useState(current.acceptedBps);
  const [result] = reviewRegister({ currency: "USD", orders: [{
    ...warehouse,
    revisions: revisions.map(r => r.id === current.id ? { ...r, acceptedBps: bps } : r),
    drafts: warehouse.drafts.map((d, i) => ({ ...d, revision: current.id, amountCents: amounts[i] }))
      .filter(d => d.amountCents > 0),
  }] });
  return <details id="technical-title" className="rp-memo rp-technical">
    <summary>Technical · Register calculation</summary>
    <h2>Test the approval boundary</h2>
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
    <p>Only positive draft amounts enter this test. The register rounds the accepted share to cents. It cannot verify delivery or payment.</p>
    <a href="#worksheet" onClick={event => {
      setBps(current.acceptedBps);
      event.currentTarget.closest("details")?.removeAttribute("open");
    }}>Restore approval and return to the plan ↑</a>
  </details>;
}
