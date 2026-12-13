import { getCollection } from "./collection";

const ADDRESS_API = "https://power-api.loe.lviv.ua/api";

/** A current outage in the network ("відключення в мережі на цей час"), as pw_accidents returns it. */
interface AccidentRecord {
  id: number;
  dateEvent?: string | null;
  datePlanIn?: string | null;
  buildingNames?: string | null;
  typeOff?: number | null;
  switchSubReason?: number | null;
  koment?: string | null;
  street?: { name?: string } | null;
}

export interface Accident {
  start: Date;
  /** Expected restoration, if LOE gave one. */
  plannedEnd?: Date;
  street?: string;
  buildings: string[];
  typeOff?: number;
  switchSubReason?: number;
  comment?: string;
}

export interface AccidentKind {
  /** As poweron.loe.lviv.ua words it, e.g. "Аварійне вимкнення". */
  label: string;
  /** Emergencies are shown in red; planned work and switching in orange. */
  emergency: boolean;
  /** Already on the card as the hourly schedule, so not listed again. */
  isHourlySchedule: boolean;
}

/** How the site labels an outage: by `switchSubReason` when it's set, otherwise by `typeOff`. */
export function accidentKind(a: Pick<Accident, "typeOff" | "switchSubReason">): AccidentKind {
  switch (a.switchSubReason ?? 0) {
    case 1:
      return { label: "Графік аварійних відключень", emergency: true, isHourlySchedule: false };
    case 2:
      return { label: "Графік погодинних відключень", emergency: false, isHourlySchedule: true };
    case 3:
      return { label: "Спеціальний графік аварійних відключень", emergency: true, isHourlySchedule: false };
  }
  switch (a.typeOff) {
    case 0:
      return { label: "Планове вимкнення", emergency: false, isHourlySchedule: false };
    case 2:
      return { label: "Оперативні перемикання", emergency: false, isHourlySchedule: false };
    case 30:
      return { label: "Можливе аварійне вимкнення", emergency: true, isHourlySchedule: false };
    default:
      // 1, and anything the site doesn't know yet, read as an emergency to be safe.
      return { label: "Аварійне вимкнення", emergency: true, isHourlySchedule: false };
  }
}

/** "35-А", "35 а", "35а" all name the same building. */
export function normalizeBuilding(name: string): string {
  return name
    .toLowerCase()
    .replace(/[\s\-–—./]+/g, "")
    .trim();
}

/** Turns records into accidents, dropping duplicates (the API repeats a record per line or meter). */
export function toAccidents(records: AccidentRecord[]): Accident[] {
  const seen = new Set<string>();
  const out: Accident[] = [];
  for (const r of records) {
    if (!r.dateEvent) continue;
    const buildings = (r.buildingNames ?? "")
      .split(/[,;]/)
      .map((b) => b.trim())
      .filter(Boolean);
    const key = [r.street?.name, buildings.join(","), r.dateEvent, r.datePlanIn, r.typeOff, r.switchSubReason].join(
      "|",
    );
    if (seen.has(key)) continue;
    seen.add(key);
    out.push({
      start: new Date(r.dateEvent),
      plannedEnd: r.datePlanIn ? new Date(r.datePlanIn) : undefined,
      street: r.street?.name ?? undefined,
      buildings,
      typeOff: r.typeOff ?? undefined,
      switchSubReason: r.switchSubReason ?? undefined,
      comment: r.koment?.trim() || undefined,
    });
  }
  return out;
}

/**
 * Outages that cover the building, beyond the hourly schedule (already on the card). One without a building list
 * covers the whole street.
 */
export function accidentsForBuilding(accidents: Accident[], building: string): Accident[] {
  const mine = normalizeBuilding(building);
  return accidents.filter(
    (a) =>
      !accidentKind(a).isHourlySchedule &&
      (a.buildings.length === 0 || a.buildings.some((b) => normalizeBuilding(b) === mine)),
  );
}

export async function fetchStreetAccidents(otgId: number, cityId: number, streetId: number): Promise<Accident[]> {
  const path = `pw_accidents?page=1&otg.id=${otgId}&city.id=${cityId}&street.id=${streetId}`;
  return toAccidents(await getCollection<AccidentRecord>(`${ADDRESS_API}/${path}`));
}
