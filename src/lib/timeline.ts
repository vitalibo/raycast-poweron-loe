import type { DaySchedule, GroupId } from "./schedule";
import { addDays, kyivDate, kyivToDate } from "./time";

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

export type DayEntry =
  | { kind: "outage"; start: Date; end: Date; state: "past" | "now" | "next" }
  /** The group's line, which we couldn't parse, shown as is. */
  | { kind: "note"; text: string };

export interface DayColumn {
  /** "YYYY-MM-DD" (Kyiv). */
  date: string;
  entries: DayEntry[];
}

/**
 * Today's and tomorrow's outages of a group, each day as it's published (not merged across midnight).
 * A day without outages, or not published yet, has no entries.
 */
export function dayColumns(days: DaySchedule[], group: GroupId, now: Date): DayColumn[] {
  const today = kyivDate(now);
  return [today, addDays(today, 1)].map((date): DayColumn => {
    const g = days.find((d) => d.date === date)?.groups[group];
    if (!g || g.kind === "on") return { date, entries: [] };
    if (g.kind === "unknown") return { date, entries: [{ kind: "note", text: g.text }] };
    const entries = g.ranges.map((r): DayEntry => {
      const start = kyivToDate(date, r.from);
      const end = kyivToDate(date, r.to <= r.from ? "24:00" : r.to);
      const state = end <= now ? "past" : start <= now ? "now" : "next";
      return { kind: "outage", start, end, state };
    });
    return { date, entries };
  });
}

/** Drops outages that are over, oldest first, until at most `max` entries are left (or none are over). */
export function dropPastToFit<T extends { kind: string; state?: string }>(entries: T[], max: number): T[] {
  const out = [...entries];
  while (out.length > max) {
    const i = out.findIndex((e) => e.kind === "outage" && e.state === "past");
    if (i < 0) break;
    out.splice(i, 1);
  }
  return out;
}

/** When the columns next change: an outage starts or ends, or midnight shifts the days. */
export function nextColumnsChange(columns: DayColumn[], now: Date): Date {
  const times = columns.flatMap((c) => c.entries.flatMap((e) => (e.kind === "outage" ? [e.start, e.end] : [])));
  times.push(kyivToDate(kyivDate(now), "24:00"));
  return times.filter((t) => t > now).sort((a, b) => a.getTime() - b.getTime())[0];
}

/** The next instant at which the status changes, to re-render a visible widget. */
export function nextChange(status: PowerStatus): Date | undefined {
  if (status.state === "off") return status.current.end;
  if (status.state === "on") return status.nextOutage?.start;
  return undefined;
}
