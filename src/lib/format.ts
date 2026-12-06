export function formatLatency(ms: number | null): string {
  if (ms === null) return "—";
  return `${ms} ms`;
}

export function formatApiCount(count: number): string {
  return `${count} APIs`;
}
