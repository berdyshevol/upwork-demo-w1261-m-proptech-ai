/** Compact price: $20M, $11.2M, $865K, $1M. Zeros are trimmed only after a decimal point. */
export function money(n: number): string {
  const trim = (x: string) => (x.includes(".") ? x.replace(/0+$/, "").replace(/\.$/, "") : x);
  const k = Math.round(n / 1_000);
  if (n >= 1_000_000 || k >= 1_000) return `$${trim((n / 1_000_000).toFixed(2))}M`;
  if (n >= 1_000) return `$${k}K`;
  return `$${n}`;
}

/** "1 unit", "2 units"; pass the plural for irregular words ("company", "companies"). */
export function plural(n: number, one: string, many = `${one}s`): string {
  return `${n} ${n === 1 ? one : many}`;
}

export function moneyFull(n: number): string {
  return "$" + n.toLocaleString("en-US");
}

export function since(days: number | null): string {
  if (days === null) return "never";
  if (days === 0) return "today";
  if (days === 1) return "1 day ago";
  return `${days} days ago`;
}

export function shortDate(iso: string | null): string {
  if (!iso) return "never";
  const d = new Date(iso + "T00:00:00Z");
  return d.toLocaleDateString("en-US", { month: "short", day: "numeric", year: "numeric", timeZone: "UTC" });
}
