import { describe, expect, it } from "vitest";
import { accidentKind, accidentsForBuilding, normalizeBuilding, toAccidents } from "../src/lib/accidents";

// Shaped like pw_accidents?otg.id=28&city.id=693 on 14.12.2026 00:10: every record came twice.
const record = (street: string, buildings: string) => ({
  id: Math.random(),
  dateEvent: "2026-12-14T00:02:22+02:00",
  datePlanIn: "2026-12-14T02:30:22+02:00",
  buildingNames: buildings,
  typeOff: 1,
  koment: "",
  street: { name: street },
});
const records = [
  record("Наукова", "35-А"),
  record("Пулюя І.", "38"),
  record("Наукова", "35-А"),
  record("Пулюя І.", "38"),
];

describe("toAccidents", () => {
  const accidents = toAccidents(records);

  it("drops duplicate records", () => {
    expect(accidents.map((a) => a.street)).toEqual(["Наукова", "Пулюя І."]);
  });

  it("parses times with their offset and an empty comment as none", () => {
    expect(accidents[0].start.toISOString()).toBe("2026-12-13T22:02:22.000Z");
    expect(accidents[0].plannedEnd?.toISOString()).toBe("2026-12-14T00:30:22.000Z");
    expect(accidents[0].comment).toBeUndefined();
  });

  it("splits a building list", () => {
    expect(toAccidents([record("Наукова", "35-А, 37; 39")])[0].buildings).toEqual(["35-А", "37", "39"]);
  });
});

describe("accidentsForBuilding", () => {
  const accidents = toAccidents([...records, record("Городоцька", "")]);

  it("matches buildings regardless of case, spaces and dashes", () => {
    expect(normalizeBuilding("35-А")).toBe(normalizeBuilding("35 а"));
    expect(accidentsForBuilding(accidents, "35а").map((a) => a.street)).toEqual(["Наукова", "Городоцька"]);
  });

  it("treats an accident without buildings as covering the whole street", () => {
    expect(accidentsForBuilding(accidents, "1").map((a) => a.street)).toEqual(["Городоцька"]);
  });

  it("doesn't confuse 38 with 3 or 38-А", () => {
    const only38 = toAccidents([record("Пулюя І.", "38")]);
    expect(accidentsForBuilding(only38, "3")).toEqual([]);
    expect(accidentsForBuilding(only38, "38-А")).toEqual([]);
  });
});

describe("accidentKind", () => {
  it("labels by typeOff when there's no switchSubReason, as the site does", () => {
    expect(accidentKind({ typeOff: 0, switchSubReason: 0 })).toMatchObject({ label: "Планове вимкнення", emergency: false });
    expect(accidentKind({ typeOff: 1, switchSubReason: 0 })).toMatchObject({ label: "Аварійне вимкнення", emergency: true });
    expect(accidentKind({ typeOff: 2 }).label).toBe("Оперативні перемикання");
    expect(accidentKind({ typeOff: 30 })).toMatchObject({ label: "Можливе аварійне вимкнення", emergency: true });
  });

  it("prefers switchSubReason when it's set", () => {
    expect(accidentKind({ typeOff: 0, switchSubReason: 1 }).label).toBe("Графік аварійних відключень");
    expect(accidentKind({ typeOff: 0, switchSubReason: 3 }).label).toBe("Спеціальний графік аварійних відключень");
    expect(accidentKind({ typeOff: 1, switchSubReason: 2 })).toMatchObject({ isHourlySchedule: true });
  });

  it("reads an unknown typeOff as an emergency", () => {
    expect(accidentKind({ typeOff: 99 }).emergency).toBe(true);
  });

  it("leaves hourly-schedule records out of a building's outages", () => {
    const hourly = toAccidents([{ ...record("Наукова", "35-А"), switchSubReason: 2 }]);
    expect(accidentsForBuilding(hourly, "35-А")).toEqual([]);
  });
});
