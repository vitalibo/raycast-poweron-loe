import { LocalStorage } from "@raycast/api";
import type { GroupId } from "./schedule";

/** The "Outage Group" preference value that means "use the group of the address set in Set My Address". */
export const BY_ADDRESS = "address";

const KEY = "saved-group";

/** Ids of the address in the LOE API, for looking up its group and its current outages. */
export interface AddressIds {
  otgId: number;
  cityId: number;
  streetId: number;
  building: string;
}

export interface SavedGroup {
  group: GroupId;
  /** e.g. "Львів, Городоцька, 15", for showing where the group came from. */
  address: string;
  /** Missing in groups saved before addresses were kept. */
  ids?: AddressIds;
}

export async function loadSavedGroup(): Promise<SavedGroup | undefined> {
  const raw = await LocalStorage.getItem<string>(KEY);
  if (!raw) return undefined;
  try {
    const saved = JSON.parse(raw) as SavedGroup;
    return saved.group ? saved : undefined;
  } catch {
    return undefined;
  }
}

export const saveGroup = (saved: SavedGroup) => LocalStorage.setItem(KEY, JSON.stringify(saved));

export interface Selection {
  group?: GroupId;
  /** Set when the group comes from a saved address. */
  saved?: SavedGroup;
}

/** The group to show: the preference itself, or the saved address's when the preference is "By Address". */
export async function resolveSelection(preference: string): Promise<Selection> {
  if (preference !== BY_ADDRESS) return { group: preference };
  const saved = await loadSavedGroup();
  return { group: saved?.group, saved };
}
