import { Action, Icon } from "@raycast/api";
import { useState } from "react";
import type { DaySchedule } from "./schedule";
import { strings } from "./strings";
import { formatWeekdayDate, kyivDate } from "./time";

/**
 * Raycast has no tabs, so a detail view shows one day at a time: today or tomorrow, switched with Enter (the other
 * day) or ⌘1 / ⌘2. Shared by the commands that show a day.
 */
export function useDayTabs(schedules: DaySchedule[] | undefined) {
  const [tab, setTab] = useState(0);
  const now = new Date();
  const today = kyivDate(now);
  const days = (schedules ?? []).filter((d) => d.date >= today).slice(0, 2);
  const day = days[Math.min(tab, days.length - 1)];
  const t = strings();
  const title = day ? `${day.date === today ? t.today : t.tomorrow} · ${formatWeekdayDate(day.date, t)}` : undefined;
  return { now, today, days, day, title, setTab };
}

export function DayTabActions({ tabs }: { tabs: ReturnType<typeof useDayTabs> }) {
  const { days, day, today, setTab } = tabs;
  // With one day (e.g. after midnight, before tomorrow is published) there's nothing to switch to.
  if (days.length < 2) return null;
  const label = (d: DaySchedule) => `Show ${d.date === today ? "Today" : "Tomorrow"}`;
  const other = days.find((d) => d !== day)!;
  const otherIndex = days.indexOf(other);
  // Enter and its ⌘ shortcut both go to the other day; the shown one has no action.
  return (
    <Action
      title={label(other)}
      icon={Icon.Calendar}
      shortcut={{ modifiers: ["cmd"], key: otherIndex === 0 ? "1" : "2" }}
      onAction={() => setTab(otherIndex)}
    />
  );
}
