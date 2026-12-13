import { Action, ActionPanel, Detail, Icon, Keyboard } from "@raycast/api";
import { useCachedPromise } from "@raycast/utils";
import { SITE_URL, fetchSchedules } from "./lib/api";
import { DayTabActions, useDayTabs } from "./lib/day-tabs";
import { roundedImageMarkdown } from "./lib/rounded-image";

/** LOE's own picture of the schedule, as published on poweron.loe.lviv.ua. */
export default function ScheduleImage() {
  const { data, isLoading, revalidate } = useCachedPromise(fetchSchedules, [], { keepPreviousData: true });
  const tabs = useDayTabs(data);
  const { day } = tabs;
  const alt = `Графік на ${day?.date ?? ""}`;
  const rounded = useCachedPromise(roundedImageMarkdown, [day?.imageUrl ?? "", alt], { execute: !!day?.imageUrl });

  const markdown = day?.imageUrl
    ? // The plain picture shows while the rounded one is being made.
      (rounded.data ?? `![${alt}](${day.imageUrl})`)
    : isLoading
      ? ""
      : day
        ? "LOE не опублікувало картинку для цього дня."
        : "Графік ще не опубліковано.";

  return (
    <Detail
      isLoading={isLoading}
      navigationTitle={tabs.title ?? "Графік відключень"}
      markdown={markdown}
      actions={
        <ActionPanel>
          <DayTabActions tabs={tabs} />
          {day?.imageUrl && <Action.OpenInBrowser title="Open Image in Browser" url={day.imageUrl} />}
          {day?.imageUrl && <Action.CopyToClipboard title="Copy Image URL" content={day.imageUrl} />}
          <Action.OpenInBrowser title="Open Poweron.loe.lviv.ua" url={SITE_URL} />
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
