import { describe, expect, it } from "vitest";
import fixture from "./fixtures/menus-2026-12-13.json";
import { extractSchedules } from "../src/lib/api";
import { htmlToLines, parseGroupText, parseSchedule } from "../src/lib/schedule";

describe("extractSchedules (real API response 13.12.2026)", () => {
  const days = extractSchedules(fixture);

  it("returns Today and Tomorrow sorted by date, skipping the archive", () => {
    expect(days.map((d) => d.date)).toEqual(["2026-12-13", "2026-12-14"]);
  });

  it("parses header metadata and makes image URLs absolute", () => {
    expect(days[1].updatedAt).toBe("2026-12-13T20:41");
    expect(days[1].imageUrl).toBe("https://api.loe.lviv.ua/media/6b1ee6ef561e0_GPV.png");
  });

  it("parses all 12 groups", () => {
    expect(Object.keys(days[0].groups)).toHaveLength(12);
    expect(Object.values(days[0].groups).every((g) => g.kind === "on")).toBe(true);
  });

  it("parses single and multiple outage ranges", () => {
    expect(days[1].groups["1.1"]).toEqual({ kind: "off", ranges: [{ from: "13:00", to: "15:00" }] });
    expect(days[1].groups["2.2"]).toEqual({
      kind: "off",
      ranges: [
        { from: "08:00", to: "11:30" },
        { from: "18:30", to: "20:00" },
      ],
    });
  });
});

describe("extractSchedules response shapes", () => {
  const menus = fixture["hydra:member"];

  it("accepts a plain array of menus (seen 14.12.2026)", () => {
    expect(extractSchedules(menus).map((d) => d.date)).toEqual(["2026-12-13", "2026-12-14"]);
  });

  it("accepts an API Platform 3 `member` collection", () => {
    expect(extractSchedules({ member: menus })).toHaveLength(2);
  });

  it("returns nothing for an unknown shape instead of throwing", () => {
    expect(extractSchedules({})).toEqual([]);
  });
});

describe("parseGroupText", () => {
  it("accepts 'по' as on the schedule image and single-digit hours", () => {
    expect(parseGroupText("Електроенергії немає з 8:00 по 11:30.")).toEqual({
      kind: "off",
      ranges: [{ from: "08:00", to: "11:30" }],
    });
  });

  it("keeps unrecognised wording as unknown", () => {
    expect(parseGroupText("Можливі аварійні відключення.")).toEqual({
      kind: "unknown",
      text: "Можливі аварійні відключення.",
    });
  });
});

describe("parseSchedule", () => {
  it("returns null for a fragment without a dated header", () => {
    expect(parseSchedule("<p>Група 1.1. Електроенергія є.</p>")).toBeNull();
  });

  it("handles <br> separators and entities", () => {
    expect(htmlToLines("Графік&nbsp;на 01.01.2027<br/>Група&#32;1.1. Електроенергія є.")).toEqual([
      "Графік на 01.01.2027",
      "Група 1.1. Електроенергія є.",
    ]);
  });
});
