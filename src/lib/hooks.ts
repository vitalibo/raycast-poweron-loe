import { useCachedPromise } from "@raycast/utils";
import { useEffect, useState } from "react";
import { fetchSchedules } from "./api";
import { resolveGroup } from "./group";

/** Schedules for widgets: cached between runs, and without the failure toast, which a widget run can't show. */
export function useWidgetSchedules() {
  return useCachedPromise(fetchSchedules, [], { keepPreviousData: true, onError: () => undefined });
}

/** The group from the preference, or the one saved by Find My Group when the preference is "By Address". */
export function useWidgetGroup(preference: string) {
  return useCachedPromise(resolveGroup, [preference], { onError: () => undefined });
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
