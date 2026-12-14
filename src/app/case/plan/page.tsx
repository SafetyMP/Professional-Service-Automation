import { RebillPlan } from "./rebill-plan";

export const metadata = {
  title: "Friday close | Project accounting",
  description: "Allocate two competing billing requests after a consulting client revises its sign-off.",
};

export default async function PlanPage({ searchParams }: { searchParams: Promise<{ split?: string | string[] }> }) {
  const { split } = await searchParams;
  return <RebillPlan queueHref="/case/queue" split={typeof split === "string" ? split : null} />;
}
