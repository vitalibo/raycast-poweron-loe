import { getCollection, membersOf, type Collection } from "./collection";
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

/** Picks the day schedules ("Today", "Tomorrow") out of the menus response, sorted by date. */
export function extractSchedules(json: Collection<Menu>): DaySchedule[] {
  return schedulesFromMenus(membersOf(json));
}

function schedulesFromMenus(menus: Menu[]): DaySchedule[] {
  const byDate = new Map<string, DaySchedule>();
  for (const menu of menus) {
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
  return schedulesFromMenus(await getCollection<Menu>(SCHEDULE_URL));
}
