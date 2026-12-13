import type { Metadata } from "next";
import { BillingQueue } from "./billing-queue";

export const metadata: Metadata = {
  title: "Billing exception queue | Project accounting",
  description: "Compare corrected sign-offs with issued invoices and open drafts, then preview the remaining exposure.",
};

export default function BillingQueuePage() {
  return <BillingQueue previousHref="/case" />;
}
