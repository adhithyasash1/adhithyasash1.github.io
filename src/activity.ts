export const personal = "adhithyasash1";
export const work = "sashiadhithya";
export const levels = [0, 1, 5, 10, 20];

export function shade(count: number): number {
  return levels.filter((threshold) => count >= threshold).length - 1;
}

export function dayLabel(date: string, count: number): string {
  return `${date}, ${count} contribution${count === 1 ? "" : "s"}`;
}

interface Calendar {
  start: string;
  counts: number[];
}

export function dateAt(start: string, index: number): Date {
  return new Date(Date.parse(start) + index * 86400000);
}

function tooltipCounts(html: string): Map<string, number> {
  const entries = new Map<string, number>();
  for (const [, id, raw] of html.matchAll(
    /<tool-tip\b[^>]*\bfor="([^"]+)"[^>]*>\s*(No|[\d,]+) contributions? on /g,
  )) {
    const count = raw === "No" ? 0 : Number(raw.replaceAll(",", ""));
    if (!Number.isSafeInteger(count) || entries.has(id))
      throw new Error("Invalid contribution count");
    entries.set(id, count);
  }
  return entries;
}

// GitHub groups cells by weekday. Join by ID before sorting by calendar date.
export function parseCalendar(html: string): Calendar {
  const tips = tooltipCounts(html);
  const days = new Map<string, number>();
  for (const [cell] of html.matchAll(/<td\b[^>]*\bdata-date="[^"]+"[^>]*>/g)) {
    const date = cell.match(/data-date="(\d{4}-\d{2}-\d{2})"/)?.[1];
    const id = cell.match(/\sid="([^"]+)"/)?.[1];
    if (!date || days.has(date)) throw new Error("Invalid or duplicate contribution date");
    const count = id && tips.get(id);
    if (typeof count !== "number") throw new Error(`Missing count for ${date}`);
    days.set(date, count);
  }
  const sorted = [...days].sort(([a], [b]) => a.localeCompare(b));
  if (sorted.length < 365 || sorted.length > 372) throw new Error("Incomplete calendar dates");
  const start = sorted[0][0];
  const counts = sorted.map(([date, count], i) => {
    if (dateAt(start, i).toISOString().slice(0, 10) !== date)
      throw new Error("Gap in calendar dates");
    return count;
  });
  const reported = html.match(/([\d,]+)\s+contributions?\s+in the last year/i)?.[1];
  if (Number(reported?.replaceAll(",", "")) !== sum(counts))
    throw new Error("Calendar total mismatch");
  return { start, counts };
}

export function sum(counts: number[]): number {
  return counts.reduce((total, n) => total + n, 0);
}

export function combine(
  a: Calendar,
  b: Calendar,
): { all: number[]; personal: number[]; work: number[] } {
  if (a.start !== b.start || a.counts.length !== b.counts.length)
    throw new Error("Account dates differ");
  return { all: a.counts.map((n, i) => n + b.counts[i]), personal: a.counts, work: b.counts };
}
