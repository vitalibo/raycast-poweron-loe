/**
 * Parsing of the textual schedule published by Lvivoblenergo in `rawHtml`, e.g.:
 *
 *   Графік погодинних відключень на 14.12.2026
 *   Інформація станом на 20:41 13.12.2026
 *   Група 1.1. Електроенергія є.
 *   Група 2.2. Електроенергії немає з 08:00 до 11:30, з 18:30 до 20:00.
 */

/** Group id such as "1.1" … "6.2". */
export type GroupId = string;

/** Local Kyiv wall-clock range, "HH:MM". `to` may be "24:00". */
export interface TimeRange {
  from: string;
  to: string;
}

export type GroupSchedule =
  | { kind: "on" }
  | { kind: "off"; ranges: TimeRange[] }
  /** A line we couldn't interpret; `text` is shown to the user as is. */
  | { kind: "unknown"; text: string };

export interface DaySchedule {
  /** Schedule date, "YYYY-MM-DD" (Kyiv). */
  date: string;
  /** When LOE last updated it, "YYYY-MM-DDTHH:MM" (Kyiv), if present. */
  updatedAt?: string;
  groups: Record<GroupId, GroupSchedule>;
  /** Absolute URL of the schedule image, if any. */
  imageUrl?: string;
}

const ENTITIES: Record<string, string> = { amp: "&", lt: "<", gt: ">", quot: '"', apos: "'", nbsp: " " };

/** Turns the HTML fragment into trimmed non-empty text lines. */
export function htmlToLines(html: string): string[] {
  return html
    .replace(/<br\s*\/?>/gi, "\n")
    .replace(/<\/(p|div|li|h\d)>/gi, "\n")
    .replace(/<[^>]+>/g, "")
    .replace(/&(#x?[0-9a-f]+|\w+);/gi, (m, code: string) => {
      if (code[0] === "#") {
        const n = code[1].toLowerCase() === "x" ? parseInt(code.slice(2), 16) : parseInt(code.slice(1), 10);
        return Number.isFinite(n) ? String.fromCodePoint(n) : m;
      }
      return ENTITIES[code.toLowerCase()] ?? m;
    })
    .split("\n")
    .map((l) => l.replace(/\s+/g, " ").trim())
    .filter(Boolean);
}

const DATE_RE = /(\d{2})\.(\d{2})\.(\d{4})/;
const UPDATED_RE = /станом на (\d{1,2}:\d{2}) (\d{2})\.(\d{2})\.(\d{4})/i;
const GROUP_RE = /^Група (\d+\.\d+)\.?\s*(.*)$/i;
const RANGE_RE = /з\s*(\d{1,2}:\d{2})\s*(?:до|по)\s*(\d{1,2}:\d{2})/gi;

const pad = (t: string) => t.padStart(5, "0");

export function parseGroupText(text: string): GroupSchedule {
  const ranges = [...text.matchAll(RANGE_RE)].map((m) => ({ from: pad(m[1]), to: pad(m[2]) }));
  if (/немає/i.test(text) && ranges.length > 0) return { kind: "off", ranges };
  if (/електроенергія є/i.test(text) && ranges.length === 0) return { kind: "on" };
  return { kind: "unknown", text };
}

/** Returns null when the fragment doesn't look like a schedule (no date header). */
export function parseSchedule(html: string, imageUrl?: string): DaySchedule | null {
  const lines = htmlToLines(html);
  const header = lines.find((l) => /графік/i.test(l) && DATE_RE.test(l));
  const dm = header?.match(DATE_RE);
  if (!dm) return null;

  const schedule: DaySchedule = { date: `${dm[3]}-${dm[2]}-${dm[1]}`, groups: {}, imageUrl };

  for (const line of lines) {
    const um = line.match(UPDATED_RE);
    if (um) {
      schedule.updatedAt = `${um[4]}-${um[3]}-${um[2]}T${pad(um[1])}`;
      continue;
    }
    const gm = line.match(GROUP_RE);
    if (gm) schedule.groups[gm[1]] = parseGroupText(gm[2]);
  }
  return schedule;
}

export function formatRanges(ranges: TimeRange[]): string {
  return ranges.map((r) => `${r.from}–${r.to}`).join(", ");
}
