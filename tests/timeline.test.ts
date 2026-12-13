import { describe, expect, it } from "vitest";
import fixture from "./fixtures/menus-2026-12-13.json";
import { extractSchedules } from "../src/lib/api";
import type { DaySchedule } from "../src/lib/schedule";
import {
  addDays,
  formatCountdown,
  formatDuration,
  formatWeekdayDate,
  kyivDate,
  kyivToDate,
  nextMinute,
} from "../src/lib/time";
import { dayColumns, dropPastToFit, getStatus, nextColumnsChange, outagesForGroup } from "../src/lib/timeline";

const days = extractSchedules(fixture);
const at = (date: string, time: string) => kyivToDate(date, time);

describe("kyivToDate", () => {
  it("uses UTC+2 in winter and UTC+3 in summer", () => {
    expect(at("2026-12-14", "08:00").toISOString()).toBe("2026-12-14T06:00:00.000Z");
    expect(at("2026-07-01", "08:00").toISOString()).toBe("2026-07-01T05:00:00.000Z");
  });

  it("treats 24:00 as the next midnight", () => {
    expect(at("2026-12-14", "24:00").toISOString()).toBe("2026-12-14T22:00:00.000Z");
    expect(kyivDate(at("2026-12-14", "24:00"))).toBe("2026-12-15");
  });
});

describe("getStatus for group 2.2 on 14.12.2026", () => {
  it("before the first outage: on, counting down to 08:00", () => {
    const s = getStatus(days, "2.2", at("2026-12-14", "07:00"));
    expect(s).toEqual({ state: "on", nextOutage: { start: at("2026-12-14", "08:00"), end: at("2026-12-14", "11:30") } });
  });

  it("during an outage: off until 11:30, next at 18:30", () => {
    const s = getStatus(days, "2.2", at("2026-12-14", "09:15"));
    expect(s.state).toBe("off");
    if (s.state !== "off") return;
    expect(s.current.end).toEqual(at("2026-12-14", "11:30"));
    expect(s.nextOutage?.start).toEqual(at("2026-12-14", "18:30"));
  });

  it("at the exact end of an outage: power is back", () => {
    expect(getStatus(days, "2.2", at("2026-12-14", "11:30")).state).toBe("on");
  });

  it("after the last outage: on with nothing scheduled", () => {
    expect(getStatus(days, "2.2", at("2026-12-14", "21:00"))).toEqual({ state: "on", nextOutage: undefined });
  });

  it("today (13.12) has no outages but tomorrow's are visible", () => {
    const s = getStatus(days, "2.2", at("2026-12-13", "22:00"));
    expect(s.state === "on" && s.nextOutage?.start).toEqual(at("2026-12-14", "08:00"));
  });

  it("is unknown when there's no schedule for today", () => {
    expect(getStatus(days, "2.2", at("2026-12-16", "10:00"))).toEqual({ state: "unknown" });
  });
});

describe("dayColumns", () => {
  it("a day without outages is an empty column; tomorrow lists both", () => {
    const [today, tomorrow] = dayColumns(days, "2.2", at("2026-12-13", "23:00"));
    expect(today).toEqual({ date: "2026-12-13", entries: [] });
    expect(tomorrow.date).toBe("2026-12-14");
    expect(tomorrow.entries.map((e) => e.kind === "outage" && e.state)).toEqual(["next", "next"]);
  });

  it("marks past and ongoing outages; an unpublished tomorrow is empty", () => {
    const [today, tomorrow] = dayColumns(days, "2.2", at("2026-12-14", "19:00"));
    expect(today.entries.map((e) => e.kind === "outage" && e.state)).toEqual(["past", "now"]);
    expect(tomorrow).toEqual({ date: "2026-12-15", entries: [] });
  });

  it("keeps an unparsed line as a note", () => {
    const odd: DaySchedule[] = [{ date: "2026-12-14", groups: { "1.1": { kind: "unknown", text: "Можливі відключення" } } }];
    expect(dayColumns(odd, "1.1", at("2026-12-14", "10:00"))).toEqual([
      { date: "2026-12-14", entries: [{ kind: "note", text: "Можливі відключення" }] },
      { date: "2026-12-15", entries: [] },
    ]);
  });

  it("next change is the next outage boundary, or midnight", () => {
    const n = at("2026-12-14", "09:00");
    expect(nextColumnsChange(dayColumns(days, "2.2", n), n)).toEqual(at("2026-12-14", "11:30"));
    const late = at("2026-12-14", "21:00");
    expect(nextColumnsChange(dayColumns(days, "2.2", late), late)).toEqual(at("2026-12-15", "00:00"));
  });
});

describe("dropPastToFit", () => {
  const past = (n: number) => ({ kind: "outage", state: "past", n });
  const next = (n: number) => ({ kind: "outage", state: "next", n });
  const accident = { kind: "accident", n: 0 };

  it("drops outages that are over, oldest first, until the entries fit", () => {
    expect(dropPastToFit([accident, past(1), past(2), next(3)], 2)).toEqual([accident, next(3)]);
    expect(dropPastToFit([accident, past(1), past(2), next(3)], 3)).toEqual([accident, past(2), next(3)]);
  });

  it("keeps everything that isn't over, even if it doesn't fit", () => {
    expect(dropPastToFit([accident, next(1), next(2)], 2)).toEqual([accident, next(1), next(2)]);
  });
});

describe("formatDuration / formatWeekdayDate / addDays", () => {
  it("formats countdowns as H:MM, rounding up to the minute", () => {
    expect(formatCountdown(5_000_000)).toBe("1:24");
    expect(formatCountdown(45 * 60_000)).toBe("0:45");
    expect(formatCountdown(1)).toBe("0:01");
    expect(formatCountdown(-5)).toBe("0:00");
  });

  it("steps to the next whole minute", () => {
    expect(nextMinute(new Date("2026-12-14T06:00:30Z")).toISOString()).toBe("2026-12-14T06:01:00.000Z");
    expect(nextMinute(new Date("2026-12-14T06:00:00Z")).toISOString()).toBe("2026-12-14T06:01:00.000Z");
  });

  it("formats weekday dates and crosses year ends", () => {
    expect(formatWeekdayDate("2026-12-14")).toBe("пн 14.12");
    expect(addDays("2026-12-31", 1)).toBe("2027-01-01");
  });

  it("formats hours and minutes", () => {
    expect(formatDuration(3.5 * 3600_000)).toBe("3 год 30 хв");
    expect(formatDuration(2 * 3600_000)).toBe("2 год");
    expect(formatDuration(30 * 60_000)).toBe("30 хв");
  });
});

describe("outagesForGroup", () => {
  it("merges an outage that crosses midnight", () => {
    const two: DaySchedule[] = [
      { date: "2026-12-14", groups: { "1.1": { kind: "off", ranges: [{ from: "22:00", to: "24:00" }] } } },
      { date: "2026-12-15", groups: { "1.1": { kind: "off", ranges: [{ from: "00:00", to: "02:00" }] } } },
    ];
    expect(outagesForGroup(two, "1.1")).toEqual([{ start: at("2026-12-14", "22:00"), end: at("2026-12-15", "02:00") }]);
  });

  it("reads 'до 00:00' as the end of the day", () => {
    const one: DaySchedule[] = [
      { date: "2026-12-14", groups: { "1.1": { kind: "off", ranges: [{ from: "22:00", to: "00:00" }] } } },
    ];
    expect(outagesForGroup(one, "1.1")[0].end).toEqual(at("2026-12-15", "00:00"));
  });
});
