/**
 * A day's schedule drawn as an SVG chart, like LOE's picture: a row per group, a column per hour, each hour split
 * into two half-hour cells since outages start and end on the half hour.
 */
import type { DaySchedule, GroupSchedule } from "./schedule";

const SLOT_MINUTES = 30;
const SLOTS = (24 * 60) / SLOT_MINUTES;

const toMinutes = (t: string) => {
  const [h, m] = t.split(":").map(Number);
  return h * 60 + m;
};

/** Which half-hour slots of the day are without power; undefined for a line we couldn't parse. */
export function offSlots(g: GroupSchedule): boolean[] | undefined {
  if (g.kind === "unknown") return undefined;
  const slots = new Array<boolean>(SLOTS).fill(false);
  if (g.kind === "off") {
    for (const r of g.ranges) {
      const from = toMinutes(r.from);
      const to = toMinutes(r.to) <= from ? 24 * 60 : toMinutes(r.to);
      for (let i = 0; i < SLOTS; i++) {
        // Any overlap marks the slot, so an odd boundary like 13:15 still shows.
        if (i * SLOT_MINUTES < to && (i + 1) * SLOT_MINUTES > from) slots[i] = true;
      }
    }
  }
  return slots;
}

/** Off runs as [start slot, end slot) pairs, so a 3.5-hour outage is one rectangle rather than seven. */
export function offRuns(slots: boolean[]): [number, number][] {
  const runs: [number, number][] = [];
  slots.forEach((off, i) => {
    if (!off) return;
    const last = runs[runs.length - 1];
    if (last && last[1] === i) last[1] = i + 1;
    else runs.push([i, i + 1]);
  });
  return runs;
}

export interface ChartOptions {
  /** Highlighted row. */
  myGroup?: string;
  /** Minutes since midnight, drawn as a "now" line (today only). */
  nowMinutes?: number;
  dark?: boolean;
}

const LIGHT = { text: "#2B2B2B", muted: "#8A8F98", grid: "#D5D9E0", off: "#8FA3E8", mine: "#FFF3C4", now: "#E5484D" };
const DARK = { text: "#ECECEC", muted: "#8A8F98", grid: "#3E434B", off: "#5E78D6", mine: "#4A4224", now: "#FF6369" };

const LABEL_W = 48;
const HOUR_W = 26;
const TOTAL_W = 48;
const HEADER_H = 22;
const ROW_H = 22;
export const CHART_WIDTH = LABEL_W + 24 * HOUR_W + TOTAL_W;

const esc = (s: string) => s.replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;");
const hours = (h: number) => `${String(h).replace(".", ",")} год`;

export function renderChartSvg(day: DaySchedule, { myGroup, nowMinutes, dark }: ChartOptions = {}): string {
  const c = dark ? DARK : LIGHT;
  const groups = Object.keys(day.groups).sort((a, b) => a.localeCompare(b, undefined, { numeric: true }));
  const height = HEADER_H + groups.length * ROW_H + 1;
  const x0 = LABEL_W;
  const slotW = HOUR_W / 2;
  const out: string[] = [];

  // Header: hour labels.
  for (let h = 0; h < 24; h++) {
    const x = x0 + h * HOUR_W + HOUR_W / 2;
    out.push(`<text x="${x}" y="15" text-anchor="middle" fill="${c.muted}">${String(h).padStart(2, "0")}</text>`);
  }
  out.push(`<text x="${x0 + 24 * HOUR_W + TOTAL_W / 2}" y="15" text-anchor="middle" fill="${c.muted}">год</text>`);

  groups.forEach((id, row) => {
    const y = HEADER_H + row * ROW_H;
    const mine = id === myGroup;
    if (mine) out.push(`<rect x="0" y="${y}" width="${CHART_WIDTH}" height="${ROW_H}" fill="${c.mine}"/>`);
    const weight = mine ? ` font-weight="700"` : "";
    out.push(`<text x="8" y="${y + 15}" fill="${c.text}"${weight}>${esc(id)}</text>`);

    const slots = offSlots(day.groups[id]);
    if (!slots) {
      const g = day.groups[id];
      const text = g.kind === "unknown" ? g.text : "?";
      out.push(`<text x="${x0 + 6}" y="${y + 15}" fill="${c.muted}">${esc(text.slice(0, 90))}</text>`);
      return;
    }
    for (const [from, to] of offRuns(slots)) {
      out.push(
        `<rect x="${x0 + from * slotW}" y="${y + 3}" width="${(to - from) * slotW}" height="${ROW_H - 6}" rx="3" fill="${c.off}"/>`,
      );
    }
    const total = slots.filter(Boolean).length / 2;
    out.push(
      `<text x="${x0 + 24 * HOUR_W + TOTAL_W / 2}" y="${y + 15}" text-anchor="middle" fill="${total ? c.text : c.muted}"${weight}>${total ? hours(total) : "—"}</text>`,
    );
  });

  // Grid: hour lines over the whole body, row lines across.
  for (let h = 0; h <= 24; h++) {
    const x = x0 + h * HOUR_W;
    out.push(`<line x1="${x}" y1="${HEADER_H}" x2="${x}" y2="${height - 1}" stroke="${c.grid}" stroke-width="1"/>`);
  }
  for (let r = 0; r <= groups.length; r++) {
    const y = HEADER_H + r * ROW_H;
    out.push(`<line x1="0" y1="${y}" x2="${CHART_WIDTH}" y2="${y}" stroke="${c.grid}" stroke-width="1"/>`);
  }

  if (nowMinutes !== undefined) {
    const x = x0 + (nowMinutes / 60) * HOUR_W;
    out.push(`<line x1="${x}" y1="${HEADER_H - 4}" x2="${x}" y2="${height - 1}" stroke="${c.now}" stroke-width="2"/>`);
    out.push(`<circle cx="${x}" cy="${HEADER_H - 4}" r="3" fill="${c.now}"/>`);
  }

  return [
    `<svg xmlns="http://www.w3.org/2000/svg" width="${CHART_WIDTH}" height="${height}" viewBox="0 0 ${CHART_WIDTH} ${height}"`,
    ` font-family="-apple-system, BlinkMacSystemFont, 'Helvetica Neue', sans-serif" font-size="12">`,
    ...out,
    `</svg>`,
  ].join("");
}

/** Markdown image of the chart, embedded as a data URI. */
export function chartMarkdown(day: DaySchedule, options: ChartOptions = {}): string {
  const svg = renderChartSvg(day, options);
  return `![Графік на ${day.date}](data:image/svg+xml;base64,${Buffer.from(svg).toString("base64")})`;
}
