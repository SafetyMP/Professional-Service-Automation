import type { Metadata } from "next";
import { BillingQueue } from "./billing-queue";

export const metadata: Metadata = {
  title: "Friday close | Billing register",
  description: "Compare corrected sign-offs with issued invoices and open drafts, then preview the remaining exposure.",
};

export default async function BillingQueuePage({ searchParams }: {
  searchParams: Promise<{ order?: string | string[]; split?: string | string[] }>;
}) {
  const { order, split } = await searchParams;
  return <BillingQueue initialOrder={typeof order === "string" ? order : null}
    planHref="/case/plan" split={typeof split === "string" ? split : null} />;
}
