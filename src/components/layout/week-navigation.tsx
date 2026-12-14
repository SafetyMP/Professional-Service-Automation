import Link from "next/link";
import { addWeeks, format, isValid, parseISO, startOfWeek } from "date-fns";

export function selectedWeek(value: string | undefined, today = new Date()) {
  const parsed = value && /^\d{4}-\d{2}-\d{2}$/.test(value) ? parseISO(value) : today;
  return startOfWeek(isValid(parsed) ? parsed : today, { weekStartsOn: 1 });
}

export function WeekNavigation({ week, page }: { week: Date; page: "/time" | "/resources/utilization" }) {
  const time = page === "/time";
  const key = (step: number) => format(addWeeks(week, step), "yyyy-MM-dd");
  return <nav aria-label="Week selection" className="mb-4 flex flex-wrap items-center gap-x-5 gap-y-1 rounded-lg border bg-white px-4 py-2 text-sm
    [&_a]:inline-flex [&_a]:min-h-9 [&_a]:items-center [&_a]:text-teal-800 [&_a]:underline [&_a]:underline-offset-4">
    <strong>Week of {format(week, "MMM d, yyyy")}</strong>
    <Link href={`${page}?week=${key(-1)}`}>← Previous week</Link>
    <Link href={page}>This week</Link>
    <Link href={`${page}?week=${key(1)}`}>Next week →</Link>
    <Link href={`${time ? "/resources/utilization" : "/time"}?week=${key(0)}`}>
      {time ? "Compare utilization" : "View my timesheet"}
    </Link>
  </nav>;
}
