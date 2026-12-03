/**
 * Calendar days, stored as YYYY-MM-DD. Day arithmetic works on year, month and day numbers
 * and never adds hours to a clock time, so clock-change days and leap days cannot shift a date.
 */

const DAY_RE = /^(\d{4})-(\d{2})-(\d{2})$/;

function parts(d: string): [number, number, number] {
  const m = DAY_RE.exec(d);
  if (!m) throw new Error(`not a day: ${d}`);
  return [Number(m[1]), Number(m[2]), Number(m[3])];
}

const pad = (n: number, w = 2) => String(n).padStart(w, "0");

/** The day n days after d (n may be negative). Pure calendar arithmetic. */
export function addDays(d: string, n: number): string {
  const [y, m, day] = parts(d);
  // Date.UTC is used only as a day counter: no time zone is involved.
  const t = new Date(Date.UTC(y, m - 1, day + n));
  return `${pad(t.getUTCFullYear(), 4)}-${pad(t.getUTCMonth() + 1)}-${pad(t.getUTCDate())}`;
}

/** Days from a to b (b - a). */
export function daysBetween(a: string, b: string): number {
  const [y1, m1, d1] = parts(a);
  const [y2, m2, d2] = parts(b);
  return Math.round((Date.UTC(y2, m2 - 1, d2) - Date.UTC(y1, m1 - 1, d1)) / 86_400_000);
}

/** The calendar day of an instant in a time zone. */
export function dayIn(instant: Date, timeZone: string): string {
  const f = new Intl.DateTimeFormat("en-CA", { timeZone, year: "numeric", month: "2-digit", day: "2-digit" });
  const p = Object.fromEntries(f.formatToParts(instant).map((x) => [x.type, x.value]));
  return `${p.year}-${p.month}-${p.day}`;
}

/**
 * Today, worked out on every request. It never goes back past lastDay, so a clock or
 * time zone change cannot make a day she has already seen come round again.
 */
export function today(instant: Date, timeZone: string, lastDay?: string): string {
  const d = dayIn(instant, timeZone);
  return lastDay && d < lastDay ? lastDay : d;
}

/** The Mac's time zone. */
export function systemTimeZone(): string {
  return Intl.DateTimeFormat().resolvedOptions().timeZone || "UTC";
}

export function isDay(d: string): boolean {
  if (!DAY_RE.test(d)) return false;
  return addDays(d, 0) === d;
}

const MONTHS = ["Jan", "Feb", "Mar", "Apr", "May", "Jun", "Jul", "Aug", "Sep", "Oct", "Nov", "Dec"];
const WEEKDAYS = ["Sun", "Mon", "Tue", "Wed", "Thu", "Fri", "Sat"];

/** "Fri 4 Dec" */
export function shortDay(d: string): string {
  const [y, m, day] = parts(d);
  const wd = new Date(Date.UTC(y, m - 1, day)).getUTCDay();
  return `${WEEKDAYS.at(wd)} ${day} ${MONTHS.at(m - 1)}`;
}
