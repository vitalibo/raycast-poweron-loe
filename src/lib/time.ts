/** Schedules are published in Kyiv time regardless of the Mac's time zone. */
export const TIME_ZONE = "Europe/Kyiv";

const partsFormatter = new Intl.DateTimeFormat("en-US", {
  timeZone: TIME_ZONE,
  hourCycle: "h23",
  year: "numeric",
  month: "2-digit",
  day: "2-digit",
  hour: "2-digit",
  minute: "2-digit",
  second: "2-digit",
});

function kyivParts(at: Date) {
  const parts = partsFormatter.formatToParts(at);
  const get = (type: Intl.DateTimeFormatPartTypes) => Number(parts.find((p) => p.type === type)?.value);
  return { y: get("year"), m: get("month"), d: get("day"), h: get("hour"), min: get("minute"), s: get("second") };
}

/** Offset of Kyiv from UTC at the given instant, in ms. */
function offsetMs(at: Date): number {
  const p = kyivParts(at);
  return Date.UTC(p.y, p.m - 1, p.d, p.h, p.min, p.s) - Math.floor(at.getTime() / 1000) * 1000;
}

/** Converts Kyiv wall-clock "YYYY-MM-DD" + "HH:MM" to an instant. "24:00" means the next midnight. */
export function kyivToDate(date: string, time: string): Date {
  const [y, m, d] = date.split("-").map(Number);
  const [h, min] = time.split(":").map(Number);
  const naive = Date.UTC(y, m - 1, d, h, min);
  // Two passes settle the offset around DST switches.
  let ts = naive - offsetMs(new Date(naive));
  ts = naive - offsetMs(new Date(ts));
  return new Date(ts);
}

/** Kyiv calendar date of an instant, "YYYY-MM-DD". */
export function kyivDate(at: Date): string {
  const p = kyivParts(at);
  return `${p.y}-${String(p.m).padStart(2, "0")}-${String(p.d).padStart(2, "0")}`;
}

/** Kyiv wall-clock time of an instant, "HH:MM". */
export function formatKyivTime(at: Date): string {
  const p = kyivParts(at);
  return `${String(p.h).padStart(2, "0")}:${String(p.min).padStart(2, "0")}`;
}

const WEEKDAYS = ["нд", "пн", "вт", "ср", "чт", "пт", "сб"];

/** "2026-12-31", 1 → "2027-01-01". */
export function addDays(date: string, n: number): string {
  const [y, m, d] = date.split("-").map(Number);
  return new Date(Date.UTC(y, m - 1, d + n)).toISOString().slice(0, 10);
}

/** "2026-12-14" → "пн 14.12". */
export function formatWeekdayDate(date: string): string {
  const [y, m, d] = date.split("-").map(Number);
  return `${WEEKDAYS[new Date(Date.UTC(y, m - 1, d)).getUTCDay()]} ${formatShortDate(date)}`;
}

/** 12_600_000 → "3 год 30 хв". */
export function formatDuration(ms: number): string {
  const total = Math.round(ms / 60_000);
  const h = Math.floor(total / 60);
  const m = total % 60;
  return [h && `${h} год`, m && `${m} хв`].filter(Boolean).join(" ") || "0 хв";
}

/** Time left as "H:MM", rounded up to the minute: 5_000_000 → "1:24". */
export function formatCountdown(ms: number): string {
  const total = Math.max(0, Math.ceil(ms / 60_000));
  return `${Math.floor(total / 60)}:${String(total % 60).padStart(2, "0")}`;
}

/** The start of the next minute after `at`. */
export function nextMinute(at: Date): Date {
  return new Date(Math.floor(at.getTime() / 60_000) * 60_000 + 60_000);
}

/** Minutes since Kyiv midnight. */
export function kyivMinutes(at: Date): number {
  const [h, m] = formatKyivTime(at).split(":").map(Number);
  return h * 60 + m;
}

/** "YYYY-MM-DDTHH:MM" → "HH:MM DD.MM". */
export function formatUpdatedAt(updatedAt: string): string {
  return `${updatedAt.slice(11, 16)} ${formatShortDate(updatedAt.slice(0, 10))}`;
}

/** "YYYY-MM-DD" → "DD.MM". */
export function formatShortDate(date: string): string {
  const [, m, d] = date.split("-");
  return `${d}.${m}`;
}
