import { getCollection } from "./collection";

const ADDRESS_API = "https://power-api.loe.lviv.ua/api";

/** A current outage in the network ("відключення в мережі на цей час"), as pw_accidents returns it. */
interface AccidentRecord {
  id: number;
  dateEvent?: string | null;
  datePlanIn?: string | null;
  buildingNames?: string | null;
  typeOff?: number | null;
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
  comment?: string;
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
    const key = [r.street?.name, buildings.join(","), r.dateEvent, r.datePlanIn, r.typeOff].join("|");
    if (seen.has(key)) continue;
    seen.add(key);
    out.push({
      start: new Date(r.dateEvent),
      plannedEnd: r.datePlanIn ? new Date(r.datePlanIn) : undefined,
      street: r.street?.name ?? undefined,
      buildings,
      typeOff: r.typeOff ?? undefined,
      comment: r.koment?.trim() || undefined,
    });
  }
  return out;
}

/** Accidents that cover the building; one without a building list covers the whole street. */
export function accidentsForBuilding(accidents: Accident[], building: string): Accident[] {
  const mine = normalizeBuilding(building);
  return accidents.filter((a) => a.buildings.length === 0 || a.buildings.some((b) => normalizeBuilding(b) === mine));
}

export async function fetchStreetAccidents(otgId: number, cityId: number, streetId: number): Promise<Accident[]> {
  const path = `pw_accidents?page=1&otg.id=${otgId}&city.id=${cityId}&street.id=${streetId}`;
  return toAccidents(await getCollection<AccidentRecord>(`${ADDRESS_API}/${path}`));
}
