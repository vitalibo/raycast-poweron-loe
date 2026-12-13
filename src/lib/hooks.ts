import { useCachedPromise } from "@raycast/utils";
import { useEffect, useState } from "react";
import { fetchSchedules } from "./api";
import { fetchStreetAccidents } from "./accidents";
import { resolveSelection, type AddressIds } from "./group";

/** Schedules for widgets: cached between runs, and without the failure toast, which a widget run can't show. */
export function useWidgetSchedules() {
  return useCachedPromise(fetchSchedules, [], { keepPreviousData: true, onError: () => undefined });
}

/** The group from the preference, or the saved address's when the preference is "By Address". */
export function useWidgetSelection(preference: string) {
  return useCachedPromise(resolveSelection, [preference], { onError: () => undefined });
}

/** Current outages on the saved address's street; nothing to fetch without an address. */
export function useWidgetAccidents(ids: AddressIds | undefined) {
  return useCachedPromise(fetchStreetAccidents, [ids?.otgId ?? 0, ids?.cityId ?? 0, ids?.streetId ?? 0], {
    execute: !!ids,
    onError: () => undefined,
  });
}

/** The current time, re-read just after `changeAt` so a visible card updates when the status flips. */
export function useNow(changeAt: (now: Date) => Date | undefined): Date {
  const [now, setNow] = useState(() => new Date());
  const at = changeAt(now)?.getTime();
  useEffect(() => {
    if (at === undefined) return;
    const timer = setTimeout(() => setNow(new Date()), Math.max(0, at - Date.now()) + 1000);
    return () => clearTimeout(timer);
  }, [at]);
  return now;
}
