import { describe, expect, it } from "vitest";
import fixture from "./fixtures/menus-2026-12-13.json";
import { extractSchedules } from "../src/lib/api";
import { CHART_WIDTH, chartMarkdown, offRuns, offSlots, renderChartSvg } from "../src/lib/grid";

const [today, tomorrow] = extractSchedules(fixture);

/** The off rectangles of the chart as [x, width]; rows are told apart by y. */
const rects = (svg: string, fill: string) =>
  [...svg.matchAll(new RegExp(`<rect x="([\\d.]+)" y="([\\d.]+)" width="([\\d.]+)"[^>]*fill="${fill}"`, "g"))].map(
    (m) => ({ x: Number(m[1]), y: Number(m[2]), w: Number(m[3]) }),
  );

describe("renderChartSvg", () => {
  const svg = renderChartSvg(tomorrow, { myGroup: "2.2" });

  it("is a sized SVG with an hour header and a label per group", () => {
    expect(svg.startsWith(`<svg xmlns="http://www.w3.org/2000/svg" width="${CHART_WIDTH}"`)).toBe(true);
    expect(svg).toContain(">00</text>");
    expect(svg).toContain(">23</text>");
    for (const g of ["1.1", "3.2", "6.2"]) expect(svg).toContain(`>${g}</text>`);
  });

  it("fits the width of a Raycast detail view", () => {
    expect(CHART_WIDTH).toBe(48 + 24 * 26);
    expect(CHART_WIDTH).toBeLessThanOrEqual(700);
  });

  it("keeps the background transparent with contrasting grid lines", () => {
    expect(svg).not.toMatch(/<rect width=/);
    expect(svg).toContain('stroke="#9CA3AE"');
    expect(renderChartSvg(tomorrow, { dark: true })).toContain('stroke="#6E7580"');
  });

  it("draws bars over the grid so they stay whole", () => {
    expect(svg.lastIndexOf("<line")).toBeLessThan(svg.indexOf('fill="#7F97E6"'));
  });

  it("draws each outage as one blue bar on the half-hour grid", () => {
    // 2.2 is the 4th row: 08:00–11:30 and 18:30–20:00. Label 48px, 13px per half hour, rows 20px under a 22px header.
    const row = rects(svg, "#7F97E6").filter((r) => r.y === 22 + 3 * 20 + 3);
    expect(row).toEqual([
      { x: 48 + 16 * 13, y: 85, w: 7 * 13 },
      { x: 48 + 37 * 13, y: 85, w: 3 * 13 },
    ]);
  });

  it("highlights my group's row and label", () => {
    expect(rects(svg, "#FFF3C4")).toEqual([{ x: 0, y: 22 + 3 * 20, w: CHART_WIDTH }]);
    expect(svg).toContain(`font-weight="700">2.2</text>`);
  });

  it("draws a now line only when asked, and dark colours on request", () => {
    expect(svg).not.toContain("<circle");
    const now = renderChartSvg(today, { nowMinutes: 9 * 60 + 30, dark: true });
    expect(now).toContain(`<line x1="${48 + 9.5 * 26}"`);
    expect(now).toContain("#F2F2F2");
  });

  it("draws a footer right-aligned, muted and small, below the grid", () => {
    expect(svg).not.toContain('text-anchor="end"');
    const withFooter = renderChartSvg(tomorrow, { footer: "Оновлено 20:41 13.12" });
    const height = 22 + 12 * 20 + 1 + 20;
    expect(withFooter).toContain(`height="${height}"`);
    expect(withFooter).toContain(
      `<text x="${CHART_WIDTH - 2}" y="${height - 5}" text-anchor="end" font-size="11" fill="#4A4F57">Оновлено 20:41 13.12</text>`,
    );
  });

  it("shows a day without outages with no bars", () => {
    expect(rects(renderChartSvg(today), "#7F97E6")).toEqual([]);
  });

  it("escapes an unparsed line", () => {
    const odd = { date: "2026-12-14", groups: { "1.1": { kind: "unknown" as const, text: "a < b & c" } } };
    expect(renderChartSvg(odd)).toContain("a &lt; b &amp; c");
  });
});

describe("chartMarkdown", () => {
  it("embeds the SVG as a base64 data URI", () => {
    const md = chartMarkdown(tomorrow);
    const b64 = md.match(/data:image\/svg\+xml;base64,([A-Za-z0-9+/=]+)\)$/)![1];
    expect(Buffer.from(b64, "base64").toString()).toBe(renderChartSvg(tomorrow));
  });
});

describe("offSlots / offRuns", () => {
  it("reads 'до 00:00' as the end of the day", () => {
    const slots = offSlots({ kind: "off", ranges: [{ from: "23:00", to: "00:00" }] })!;
    expect(slots.slice(44)).toEqual([false, false, true, true]);
  });

  it("marks a slot an odd boundary touches", () => {
    const slots = offSlots({ kind: "off", ranges: [{ from: "13:15", to: "14:00" }] })!;
    expect(slots.slice(26, 28)).toEqual([true, true]);
  });

  it("is undefined for an unparsed line", () => {
    expect(offSlots({ kind: "unknown", text: "?" })).toBeUndefined();
  });

  it("joins neighbouring slots into runs", () => {
    expect(offRuns([false, true, true, false, true])).toEqual([
      [1, 3],
      [4, 5],
    ]);
  });
});
