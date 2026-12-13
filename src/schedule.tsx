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
import { DayTabActions, useDayTabs } from "./lib/day-tabs";
import { chartMarkdown } from "./lib/grid";
import { resolveGroup } from "./lib/group";
import type { DaySchedule } from "./lib/schedule";
import { formatUpdatedAt, kyivMinutes } from "./lib/time";

function dayMarkdown(day: DaySchedule, today: string, now: Date, myGroup?: string): string {
  return chartMarkdown(day, {
    myGroup,
    nowMinutes: day.date === today ? kyivMinutes(now) : undefined,
    dark: environment.appearance === "dark",
    // Markdown can't style or align text, so the update time is drawn into the chart.
    footer: day.updatedAt ? `Оновлено ${formatUpdatedAt(day.updatedAt)}` : undefined,
  });
}

export default function Schedule() {
  const { group: preference } = getPreferenceValues<Preferences.Schedule>();
  const { data: myGroup, isLoading: groupLoading } = useCachedPromise(resolveGroup, [preference]);
  const { data, isLoading, revalidate } = useCachedPromise(fetchSchedules, [], { keepPreviousData: true });
  const tabs = useDayTabs(data);
  const { day, today, now } = tabs;

  const markdown = day ? dayMarkdown(day, today, now, myGroup) : isLoading ? "" : "Графік ще не опубліковано.";

  return (
    <Detail
      isLoading={isLoading || groupLoading}
      navigationTitle={tabs.title ?? "Графік відключень"}
      markdown={markdown}
      actions={
        <ActionPanel>
          <DayTabActions tabs={tabs} />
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
