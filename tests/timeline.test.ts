import { describe, expect, it } from "vitest";
import fixture from "./fixtures/menus-2026-12-13.json";
import { extractSchedules } from "../src/lib/api";
import type { DaySchedule } from "../src/lib/schedule";
import { kyivDate, kyivToDate } from "../src/lib/time";
import { getStatus, outagesForGroup } from "../src/lib/timeline";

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
