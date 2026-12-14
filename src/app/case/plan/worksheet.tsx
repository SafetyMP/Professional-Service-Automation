import register from "../queue/register.json";
import "./plan.css";

export function WorksheetNav({ href, registerOpen }: { href: string; registerOpen?: boolean }) {
  return <nav aria-label="Project accounting">
    <span><i aria-hidden="true" />Friday close</span>
    {!registerOpen && <a className="rp-tech-link" href="#technical-title" onClick={() => document.getElementById("technical-title")?.setAttribute("open", "")}>Technical</a>}
    <a href={href}>{registerOpen
      ? <><span aria-hidden="true">← </span>Back to plan</>
      : <>Inspect the register <span aria-hidden="true">→</span></>}</a>
  </nav>;
}

// Keep the two proposed amounts separate from the actual register when navigating.
// Only allow the whole $100 steps represented by the worksheet sliders.
const requests = register.orders[0].drafts.map(draft => draft.amountCents);
export function readSplit(value?: string | string[] | null): number[] {
  if (typeof value !== "string" || !/^\d{1,2}-\d{1,2}$/.test(value)) return requests;
  const amounts = value.split("-").map(n => Number(n) * 10000);
  return amounts.every((amount, index) => amount <= requests[index]) ? amounts : requests;
}

export function withSplit(href: string, amounts: number[]) {
  return href + (href.includes("?") ? "&" : "?") + "split=" + amounts.map(x => x / 10000).join("-");
}
