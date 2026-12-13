import { Action, ActionPanel, Color, Icon, Keyboard, List, getPreferenceValues } from "@raycast/api";
import { useCachedPromise } from "@raycast/utils";
import { SITE_URL, fetchSchedules } from "./lib/api";
import { resolveGroup } from "./lib/group";
import { formatRanges, type GroupSchedule } from "./lib/schedule";
import { formatShortDate } from "./lib/time";

function describe(g: GroupSchedule): { subtitle: string; icon: List.Item.Props["icon"] } {
  switch (g.kind) {
    case "on":
      return { subtitle: "Світло є", icon: { source: Icon.LightBulb, tintColor: Color.Green } };
    case "off":
      return { subtitle: formatRanges(g.ranges), icon: { source: Icon.LightBulbOff, tintColor: Color.Red } };
    default:
      return { subtitle: g.text, icon: { source: Icon.QuestionMark, tintColor: Color.SecondaryText } };
  }
}

export default function Schedule() {
  const { group: preference } = getPreferenceValues<Preferences.Schedule>();
  const { data: myGroup, isLoading: groupLoading } = useCachedPromise(resolveGroup, [preference]);
  const { data, isLoading, revalidate } = useCachedPromise(fetchSchedules, [], { keepPreviousData: true });

  return (
    <List isLoading={isLoading || groupLoading} searchBarPlaceholder="Фільтр за групою">
      {data?.length === 0 && <List.EmptyView title="Графік ще не опубліковано" />}
      {data?.map((day) => {
        // Put the user's group first.
        const groups = Object.keys(day.groups).sort((a, b) =>
          a === myGroup ? -1 : b === myGroup ? 1 : a.localeCompare(b, undefined, { numeric: true }),
        );
        const updated = day.updatedAt ? `оновлено ${day.updatedAt.slice(11)} ${formatShortDate(day.updatedAt)}` : "";
        return (
          <List.Section key={day.date} title={`Графік на ${formatShortDate(day.date)}`} subtitle={updated}>
            {groups.map((id) => {
              const { subtitle, icon } = describe(day.groups[id]);
              return (
                <List.Item
                  key={`${day.date}-${id}`}
                  title={`Група ${id}`}
                  subtitle={subtitle}
                  icon={icon}
                  keywords={[id]}
                  accessories={id === myGroup ? [{ tag: { value: "Моя група", color: Color.Blue } }] : []}
                  actions={
                    <ActionPanel>
                      {day.imageUrl && <Action.OpenInBrowser title="Open Schedule Image" url={day.imageUrl} />}
                      <Action.OpenInBrowser title="Open Poweron.loe.lviv.ua" url={SITE_URL} />
                      <Action.CopyToClipboard title="Copy Schedule" content={`Група ${id}: ${subtitle}`} />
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
            })}
          </List.Section>
        );
      })}
    </List>
  );
}
