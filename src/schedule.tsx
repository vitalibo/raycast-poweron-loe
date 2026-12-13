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
import { SITE_URL, fetchSchedules } from "./lib/api";
import { chartMarkdown } from "./lib/grid";
import { resolveGroup } from "./lib/group";
import type { DaySchedule } from "./lib/schedule";
import { formatUpdatedAt, formatWeekdayDate, kyivDate, kyivMinutes } from "./lib/time";

function daySection(day: DaySchedule, today: string, now: Date, myGroup?: string): string {
  const isToday = day.date === today;
  const title = `${isToday ? "Сьогодні" : "Завтра"}, ${formatWeekdayDate(day.date)}`;
  const updated = day.updatedAt ? ` · оновлено ${formatUpdatedAt(day.updatedAt)}` : "";
  const chart = chartMarkdown(day, {
    myGroup,
    nowMinutes: isToday ? kyivMinutes(now) : undefined,
    dark: environment.appearance === "dark",
  });
  return `### ${title}${updated}\n\n${chart}`;
}

export default function Schedule() {
  const { group: preference } = getPreferenceValues<Preferences.Schedule>();
  const { data: myGroup, isLoading: groupLoading } = useCachedPromise(resolveGroup, [preference]);
  const { data, isLoading, revalidate } = useCachedPromise(fetchSchedules, [], { keepPreviousData: true });

  const now = new Date();
  const today = kyivDate(now);
  const days = (data ?? []).filter((d) => d.date >= today);
  const legend = "Синім — світла немає · жовтим рядком — моя група · червона лінія — зараз";
  const markdown =
    days.length > 0
      ? [...days.map((d) => daySection(d, today, now, myGroup)), legend].join("\n\n")
      : isLoading
        ? ""
        : "Графік ще не опубліковано.";

  return (
    <Detail
      isLoading={isLoading || groupLoading}
      navigationTitle="Графік погодинних відключень"
      markdown={markdown}
      actions={
        <ActionPanel>
          {days.map((d) =>
            d.imageUrl ? (
              <Action.OpenInBrowser
                key={d.date}
                title={`Open Schedule Image for ${d.date === today ? "Today" : "Tomorrow"}`}
                url={d.imageUrl}
              />
            ) : null,
          )}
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
