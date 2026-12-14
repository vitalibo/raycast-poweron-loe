import { Action, ActionPanel, Detail, Icon, Keyboard } from "@raycast/api";
import { useCachedPromise } from "@raycast/utils";
import { SITE_URL, fetchSchedules } from "./lib/api";
import { DayTabActions, useDayTabs } from "./lib/day-tabs";
import { roundedImageMarkdown } from "./lib/rounded-image";
import { strings } from "./lib/strings";

/** LOE's own picture of the schedule, as published on poweron.loe.lviv.ua. */
export default function ScheduleImage() {
  const { data, isLoading, revalidate } = useCachedPromise(fetchSchedules, [], { keepPreviousData: true });
  const tabs = useDayTabs(data);
  const { day } = tabs;
  const t = strings();
  const alt = t.scheduleFor(day?.date ?? "");
  const rounded = useCachedPromise(roundedImageMarkdown, [day?.imageUrl ?? "", alt], { execute: !!day?.imageUrl });

  const markdown = day?.imageUrl
    ? // The plain picture shows while the rounded one is being made.
      (rounded.data ?? `![${alt}](${day.imageUrl})`)
    : isLoading
      ? ""
      : day
        ? t.noImage
        : t.notPublished;

  return (
    <Detail
      isLoading={isLoading}
      navigationTitle={tabs.title ?? t.scheduleTitle}
      markdown={markdown}
      actions={
        <ActionPanel>
          <DayTabActions tabs={tabs} />
          <Action.OpenInBrowser title="Open Poweron.loe.lviv.ua" url={SITE_URL} />
          {day?.imageUrl && <Action.CopyToClipboard title="Copy Image URL" content={day.imageUrl} />}
          <Action
            title="Refresh"
            icon={Icon.ArrowClockwise}
            shortcut={Keyboard.Shortcut.Common.Refresh}
            onAction={revalidate}
          />
        </ActionPanel>
      }
    />
  );
}
