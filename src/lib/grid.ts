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
  /** Small muted line under the chart, right-aligned, e.g. "Оновлено 20:41 13.12". */
  footer?: string;
}

// The background is transparent and Raycast's window is translucent, so lines and labels need enough contrast to
// read over any wallpaper showing through.
const LIGHT = {
  text: "#1C1C1E",
  muted: "#4A4F57",
  grid: "#9CA3AE",
  off: "#7F97E6",
  mine: "#FFF3C4",
  now: "#E5484D",
};
const DARK = {
  text: "#F2F2F2",
  muted: "#C2C6CC",
  grid: "#6E7580",
  off: "#5E78D6",
  mine: "#4A4224",
  now: "#FF6369",
};

const LABEL_W = 48;
const HOUR_W = 26;
const HEADER_H = 22;
const ROW_H = 20;
const FOOTER_H = 20;
export const CHART_WIDTH = LABEL_W + 24 * HOUR_W;

const esc = (s: string) => s.replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;");

export function renderChartSvg(day: DaySchedule, { myGroup, nowMinutes, dark, footer }: ChartOptions = {}): string {
  const c = dark ? DARK : LIGHT;
  const groups = Object.keys(day.groups).sort((a, b) => a.localeCompare(b, undefined, { numeric: true }));
  const bodyBottom = HEADER_H + groups.length * ROW_H;
  const height = bodyBottom + 1 + (footer ? FOOTER_H : 0);
  const width = CHART_WIDTH;
  const x0 = LABEL_W;
  const slotW = HOUR_W / 2;
  const rowY = (row: number) => HEADER_H + row * ROW_H;
  const out: string[] = [];

  // Painted back to front: highlight, grid, bars, labels, now line.
  const mineRow = myGroup === undefined ? -1 : groups.indexOf(myGroup);
  if (mineRow >= 0)
    out.push(`<rect x="0" y="${rowY(mineRow)}" width="${CHART_WIDTH}" height="${ROW_H}" fill="${c.mine}"/>`);

  for (let h = 0; h <= 24; h++) {
    const x = x0 + h * HOUR_W;
    out.push(`<line x1="${x}" y1="${HEADER_H}" x2="${x}" y2="${bodyBottom}" stroke="${c.grid}" stroke-width="1"/>`);
  }
  for (let r = 0; r <= groups.length; r++) {
    out.push(`<line x1="0" y1="${rowY(r)}" x2="${CHART_WIDTH}" y2="${rowY(r)}" stroke="${c.grid}" stroke-width="1"/>`);
  }

  for (let h = 0; h < 24; h++) {
    const x = x0 + h * HOUR_W + HOUR_W / 2;
    out.push(`<text x="${x}" y="15" text-anchor="middle" fill="${c.muted}">${String(h).padStart(2, "0")}</text>`);
  }

  groups.forEach((id, row) => {
    const y = rowY(row);
    const weight = row === mineRow ? ` font-weight="700"` : "";
    out.push(`<text x="8" y="${y + 14}" fill="${c.text}"${weight}>${esc(id)}</text>`);

    const slots = offSlots(day.groups[id]);
    if (!slots) {
      const g = day.groups[id];
      const text = g.kind === "unknown" ? g.text : "?";
      out.push(`<text x="${x0 + 6}" y="${y + 14}" fill="${c.muted}">${esc(text.slice(0, 90))}</text>`);
      return;
    }
    for (const [from, to] of offRuns(slots)) {
      out.push(
        `<rect x="${x0 + from * slotW}" y="${y + 3}" width="${(to - from) * slotW}" height="${ROW_H - 6}" rx="3" fill="${c.off}"/>`,
      );
    }
  });

  if (nowMinutes !== undefined) {
    const x = x0 + (nowMinutes / 60) * HOUR_W;
    out.push(`<line x1="${x}" y1="${HEADER_H - 4}" x2="${x}" y2="${bodyBottom}" stroke="${c.now}" stroke-width="2"/>`);
    out.push(`<circle cx="${x}" cy="${HEADER_H - 4}" r="3" fill="${c.now}"/>`);
  }

  if (footer) {
    out.push(
      `<text x="${CHART_WIDTH - 2}" y="${height - 5}" text-anchor="end" font-size="11" fill="${c.muted}">${esc(footer)}</text>`,
    );
  }

  return [
    `<svg xmlns="http://www.w3.org/2000/svg" width="${width}" height="${height}" viewBox="0 0 ${width} ${height}"`,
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
