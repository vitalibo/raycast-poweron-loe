import { getCollection } from "./collection";
import type { GroupId } from "./schedule";

/** Address lookup lives on its own host, separate from the schedules (the site's second axios client). */
const ADDRESS_API = "https://power-api.loe.lviv.ua/api";

export interface Place {
  id: number;
  name: string;
}

/** One account (meter) at an address; `chergGpv` is its hourly-schedule group. Other `cherg*` are other schedules. */
export interface Account {
  id: number;
  buildingName?: string | null;
  chergGpv?: string | null;
}

export interface Building {
  name: string;
  /** Usually one; a building whose accounts sit in different groups lists each. */
  groups: GroupId[];
}

const byName = (a: { name: string }, b: { name: string }) =>
  a.name.localeCompare(b.name, "uk", { numeric: true, sensitivity: "base" });

const places = async (path: string) =>
  (await getCollection<Place>(`${ADDRESS_API}/${path}`)).filter((p) => p.name?.trim()).sort(byName);

export const fetchOtgs = () => places("pw_otgs?pagination=false");
export const fetchCities = (otgId: number) => places(`pw_cities?pagination=false&otg.id=${otgId}`);
export const fetchStreets = (cityId: number) => places(`pw_streets?pagination=false&city.id=${cityId}`);

export async function fetchBuildings(cityId: number, streetId: number): Promise<Building[]> {
  return buildingsFromAccounts(
    await getCollection<Account>(`${ADDRESS_API}/pw_accounts?pagination=false&city.id=${cityId}&street.id=${streetId}`),
  );
}

/** Groups accounts by building, keeping the distinct groups of each; buildings sort naturally ("2", "6", "6-А", "15"). */
export function buildingsFromAccounts(accounts: Account[]): Building[] {
  const map = new Map<string, Set<GroupId>>();
  for (const a of accounts) {
    const name = a.buildingName?.trim();
    const group = a.chergGpv?.trim();
    if (!name) continue;
    const groups = map.get(name) ?? new Set<GroupId>();
    if (group && /^\d+\.\d+$/.test(group)) groups.add(group);
    map.set(name, groups);
  }
  return [...map]
    .map(([name, groups]) => ({ name, groups: [...groups].sort() }))
    .filter((b) => b.groups.length > 0)
    .sort(byName);
}
