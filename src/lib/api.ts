import { parseSchedule, type DaySchedule } from "./schedule";

export const API_BASE = "https://api.loe.lviv.ua";
export const SITE_URL = "https://poweron.loe.lviv.ua/";
const SCHEDULE_URL = `${API_BASE}/api/menus?page=1&type=photo-grafic`;

interface MenuItem {
  name?: string;
  imageUrl?: string | null;
  rawHtml?: string | null;
}

interface Menu {
  menuItems?: MenuItem[];
}

/** The API has returned a plain array, a JSON-LD `hydra:member` collection, and API Platform 3's `member`. */
type MenusResponse = Menu[] | { "hydra:member"?: Menu[]; member?: Menu[] };

function menusOf(json: MenusResponse): Menu[] {
  if (Array.isArray(json)) return json;
  return json?.["hydra:member"] ?? json?.member ?? [];
}

/** Picks the day schedules ("Today", "Tomorrow") out of the menus response, sorted by date. */
export function extractSchedules(json: MenusResponse): DaySchedule[] {
  const byDate = new Map<string, DaySchedule>();
  for (const menu of menusOf(json)) {
    for (const item of menu.menuItems ?? []) {
      if (!item.rawHtml) continue;
      const imageUrl = item.imageUrl ? new URL(item.imageUrl, API_BASE).toString() : undefined;
      const day = parseSchedule(item.rawHtml, imageUrl);
      if (!day) continue;
      const prev = byDate.get(day.date);
      if (!prev || (day.updatedAt ?? "") > (prev.updatedAt ?? "")) byDate.set(day.date, day);
    }
  }
  return [...byDate.values()].sort((a, b) => a.date.localeCompare(b.date));
}

export async function fetchSchedules(): Promise<DaySchedule[]> {
  const res = await fetch(SCHEDULE_URL, {
    headers: { Accept: "application/json" },
    signal: AbortSignal.timeout(15_000),
  });
  if (!res.ok) throw new Error(`LOE API responded ${res.status}`);
  return extractSchedules((await res.json()) as MenusResponse);
}
