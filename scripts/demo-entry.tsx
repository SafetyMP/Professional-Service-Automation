import { createRoot } from "react-dom/client";
import { BillingQueue } from "../src/app/case/queue/billing-queue";

const target = document.getElementById("root");
if (!target) throw new Error("Missing billing queue root");
const params = new URLSearchParams(location.search);
const legacy = ["progress", "treatment", "previous", "reviews", "minutes", "choice", "trial"];
if (legacy.some(key => params.has(key)) || /^#(technical|docket|prebill|pilot|selected|handoff|reviews|minutes|engagement|cutoff|trace-panel)(\/|$)/.test(location.hash)) {
  location.replace("./friday.html" + location.search + location.hash);
} else {
  createRoot(target).render(<BillingQueue previousHref="./friday.html" initialOrder={params.get("order")} />);
}
