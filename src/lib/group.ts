import { LocalStorage } from "@raycast/api";
import type { GroupId } from "./schedule";

/** The "Outage Group" preference value that means "use the group found by address". */
export const BY_ADDRESS = "address";

const KEY = "saved-group";

export interface SavedGroup {
  group: GroupId;
  /** e.g. "Львів, вул. Городоцька, 15", for showing where the group came from. */
  address: string;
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
export const clearSavedGroup = () => LocalStorage.removeItem(KEY);

/** The group to show: the preference itself, or the saved one when the preference is "By Address". */
export async function resolveGroup(preference: string): Promise<GroupId | undefined> {
  return preference === BY_ADDRESS ? (await loadSavedGroup())?.group : preference;
}
