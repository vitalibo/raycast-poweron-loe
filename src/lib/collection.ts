/**
 * LOE's API Platform responses come as a plain array, a JSON-LD `hydra:member` collection, or API Platform 3's
 * `member`. Cloudflare caches whichever one it got first by URL, so any of them can show up.
 */
export type Collection<T> = T[] | { "hydra:member"?: T[]; member?: T[] };

export function membersOf<T>(json: Collection<T> | null | undefined): T[] {
  if (Array.isArray(json)) return json;
  return json?.["hydra:member"] ?? json?.member ?? [];
}

export async function getCollection<T>(url: string): Promise<T[]> {
  const res = await fetch(url, { headers: { Accept: "application/json" }, signal: AbortSignal.timeout(30_000) });
  if (!res.ok) throw new Error(`LOE API responded ${res.status}`);
  return membersOf((await res.json()) as Collection<T>);
}
