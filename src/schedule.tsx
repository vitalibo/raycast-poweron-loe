import {
  Action,
  ActionPanel,
  Detail,
  Icon,
  Keyboard,
  LaunchType,
  environment,
  getPreferenceValues,
  launchCommand,
} from "@raycast/api";
import { useCachedPromise } from "@raycast/utils";
import { useState } from "react";
import { SITE_URL, fetchSchedules } from "./lib/api";
import { chartMarkdown } from "./lib/grid";
import { resolveGroup } from "./lib/group";
import type { DaySchedule } from "./lib/schedule";
import { formatUpdatedAt, formatWeekdayDate, kyivDate, kyivMinutes } from "./lib/time";

const dayName = (date: string, today: string) => (date === today ? "Сьогодні" : "Завтра");

function dayMarkdown(day: DaySchedule, today: string, now: Date, myGroup?: string): string {
  const chart = chartMarkdown(day, {
    myGroup,
    nowMinutes: day.date === today ? kyivMinutes(now) : undefined,
    dark: environment.appearance === "dark",
    // Markdown can't style or align text, so the update time is drawn into the chart.
    footer: day.updatedAt ? `Оновлено ${formatUpdatedAt(day.updatedAt)}` : undefined,
  });
  return chart;
}

export default function Schedule() {
  const { group: preference } = getPreferenceValues<Preferences.Schedule>();
  const { data: myGroup, isLoading: groupLoading } = useCachedPromise(resolveGroup, [preference]);
  const { data, isLoading, revalidate } = useCachedPromise(fetchSchedules, [], { keepPreviousData: true });
  // Raycast has no tabs: one day at a time, switched with Enter or ⌘1 / ⌘2.
  const [tab, setTab] = useState(0);

  const now = new Date();
  const today = kyivDate(now);
  const days = (data ?? []).filter((d) => d.date >= today).slice(0, 2);
  const day = days[Math.min(tab, days.length - 1)];
  const other = days.find((d) => d !== day);

  const markdown = day ? dayMarkdown(day, today, now, myGroup) : isLoading ? "" : "Графік ще не опубліковано.";

  return (
    <Detail
      isLoading={isLoading || groupLoading}
      navigationTitle={day ? `${dayName(day.date, today)} · ${formatWeekdayDate(day.date)}` : "Графік відключень"}
      markdown={markdown}
      actions={
        <ActionPanel>
          {other && (
            <Action
              title={`Show ${other.date === today ? "Today" : "Tomorrow"}`}
              icon={Icon.Calendar}
              onAction={() => setTab(days.indexOf(other))}
            />
          )}
          {days.map((d, i) => (
            <Action
              key={d.date}
              title={`Show ${d.date === today ? "Today" : "Tomorrow"}`}
              icon={Icon.Calendar}
              shortcut={{ modifiers: ["cmd"], key: i === 0 ? "1" : "2" }}
              onAction={() => setTab(i)}
            />
          ))}
          {day?.imageUrl && <Action.OpenInBrowser title="Open Schedule Image" url={day.imageUrl} />}
          <Action.OpenInBrowser title="Open Poweron.loe.lviv.ua" url={SITE_URL} />
          <Action
            title="Refresh"
            icon={Icon.ArrowClockwise}
            shortcut={Keyboard.Shortcut.Common.Refresh}
            onAction={revalidate}
          />
          <Action
            title="Find My Group"
            icon={Icon.MagnifyingGlass}
            onAction={() => launchCommand({ name: "find-group", type: LaunchType.UserInitiated })}
          />
        </ActionPanel>
      }
    />
  );
}
