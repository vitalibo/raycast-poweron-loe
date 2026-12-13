import type { DaySchedule, GroupId } from "./schedule";
import { kyivDate, kyivToDate } from "./time";

export interface Outage {
  start: Date;
  end: Date;
}

export type PowerStatus =
  /** `nextOutage` is undefined when nothing is scheduled within the published days. */
  | { state: "on"; nextOutage?: Outage }
  | { state: "off"; current: Outage; nextOutage?: Outage }
  /** No schedule for the current day, or the group's line couldn't be parsed. */
  | { state: "unknown"; text?: string };

/** All outages of a group across the published days, sorted, with touching ranges merged (e.g. across midnight). */
export function outagesForGroup(days: DaySchedule[], group: GroupId): Outage[] {
  const outages: Outage[] = [];
  for (const day of days) {
    const g = day.groups[group];
    if (g?.kind !== "off") continue;
    for (const r of g.ranges) {
      // "з 22:00 до 00:00" ends at the next midnight.
      const to = r.to <= r.from ? "24:00" : r.to;
      outages.push({ start: kyivToDate(day.date, r.from), end: kyivToDate(day.date, to) });
    }
  }
  outages.sort((a, b) => a.start.getTime() - b.start.getTime());

  const merged: Outage[] = [];
  for (const o of outages) {
    const last = merged[merged.length - 1];
    if (last && o.start.getTime() <= last.end.getTime()) {
      if (o.end > last.end) last.end = o.end;
    } else {
      merged.push({ ...o });
    }
  }
  return merged;
}

export function getStatus(days: DaySchedule[], group: GroupId, now: Date): PowerStatus {
  const today = days.find((d) => d.date === kyivDate(now));
  const g = today?.groups[group];
  if (!today || !g) return { state: "unknown" };
  if (g.kind === "unknown") return { state: "unknown", text: g.text };

  const outages = outagesForGroup(days, group);
  const t = now.getTime();
  const current = outages.find((o) => o.start.getTime() <= t && t < o.end.getTime());
  const nextOutage = outages.find((o) => o.start.getTime() > t);
  return current ? { state: "off", current, nextOutage } : { state: "on", nextOutage };
}

/** The next instant at which the status changes, to re-render a visible widget. */
export function nextChange(status: PowerStatus): Date | undefined {
  if (status.state === "off") return status.current.end;
  if (status.state === "on") return status.nextOutage?.start;
  return undefined;
}
