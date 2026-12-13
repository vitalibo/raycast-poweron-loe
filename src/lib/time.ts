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

/** "YYYY-MM-DD" → "DD.MM". */
export function formatShortDate(date: string): string {
  const [, m, d] = date.split("-");
  return `${d}.${m}`;
}
