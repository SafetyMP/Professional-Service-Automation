/** Utilization is approved time over capacity. Submitted time is not yet approved. */
export function approvedHours(
  entries: { userId: string; hours: number; status: string }[],
  userId: string,
): number {
  return entries
    .filter((entry) => entry.userId === userId && entry.status === "APPROVED")
    .reduce((sum, entry) => sum + entry.hours, 0);
}

export function utilizationPercent(approved: number, capacity: number): number {
  return capacity > 0 ? Math.round((approved / capacity) * 100) : 0;
}
