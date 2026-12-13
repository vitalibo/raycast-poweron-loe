import { Action, ActionPanel, Color, Icon, LaunchType, Widget, getPreferenceValues, launchCommand } from "@raycast/api";
import type { ReactElement } from "react";
import { SITE_URL } from "../lib/api";
import { useNow, useWidgetGroup, useWidgetSchedules } from "../lib/hooks";
import { formatCountdown, formatDuration, formatKyivTime, kyivDate, nextMinute } from "../lib/time";
import { dayColumns, getStatus, nextChange, nextColumnsChange, type DayEntry } from "../lib/timeline";

/** `rows` lays items out in columns of three, so each day is padded to fill whole columns. */
const ROWS_PER_COLUMN = 3;

const STATE_STYLE = {
  past: { icon: Icon.CheckCircle, color: Color.SecondaryText },
  now: { icon: Icon.LightBulbOff, color: Color.Red },
  next: { icon: Icon.Circle, color: Color.Orange },
} as const;

function entryItem(e: DayEntry, id: string, actions: ReactElement): ReactElement {
  if (e.kind === "note") {
    return <Widget.List.Item key={id} id={id} title={e.text} icon={Icon.Minus} actions={actions} />;
  }
  const style = STATE_STYLE[e.state];
  const accessory =
    e.state === "now"
      ? { text: { value: "зараз", color: Color.Red } }
      : { text: e.state === "past" ? "минуло" : formatDuration(e.end.getTime() - e.start.getTime()) };
  return (
    <Widget.List.Item
      key={id}
      id={id}
      title={`${formatKyivTime(e.start)}–${formatKyivTime(e.end)}`}
      icon={{ source: style.icon, tintColor: style.color }}
      accessories={[accessory]}
      actions={actions}
    />
  );
}

export default function OutageSchedule() {
  const { group: preference } = getPreferenceValues<Preferences.Widgets.OutageSchedule>();
  const schedules = useWidgetSchedules();
  const resolved = useWidgetGroup(preference);
  const { data, error } = schedules;
  const group = resolved.data;
  const isLoading = schedules.isLoading || resolved.isLoading;
  // With a countdown shown, tick every minute (outages start and end on whole minutes too).
  const now = useNow((n) =>
    data && group && nextChange(getStatus(data, group, n))
      ? nextMinute(n)
      : nextColumnsChange(dayColumns(data ?? [], group ?? "", n), n),
  );

  const actions = (
    <ActionPanel>
      <Action.OpenInBrowser title="Open Poweron.loe.lviv.ua" url={SITE_URL} />
    </ActionPanel>
  );

  if (!group) {
    return (
      <Widget.List
        isLoading={isLoading}
        layout={Widget.List.Layout.Rows}
        actions={
          <ActionPanel>
            <Action
              title="Find My Group"
              icon={Icon.MagnifyingGlass}
              onAction={() => launchCommand({ name: "find-group", type: LaunchType.UserInitiated })}
            />
          </ActionPanel>
        }
      >
        <Widget.EmptyState title="Оберіть групу" subtitle="Знайдіть її за адресою в Find My Group" />
      </Widget.List>
    );
  }

  if (!data) {
    return (
      <Widget.List isLoading={isLoading} layout={Widget.List.Layout.Rows} actions={actions}>
        <Widget.EmptyState
          title={error ? "Не вдалося завантажити графік" : "Завантаження графіка…"}
          subtitle={error ? "Спробую пізніше" : undefined}
        />
      </Widget.List>
    );
  }

  const today = kyivDate(now);
  const status = getStatus(data, group, now);
  const changeAt = nextChange(status);
  const countdown: Widget.Accessory[] = changeAt
    ? [
        {
          text: {
            value: formatCountdown(changeAt.getTime() - now.getTime()),
            color: status.state === "off" ? Color.Red : Color.Green,
          },
          icon: { source: Icon.Clock, tintColor: status.state === "off" ? Color.Red : Color.Green },
          tooltip: `${status.state === "off" ? "До ввімкнення" : "До вимкнення"} о ${formatKyivTime(changeAt)}`,
        },
      ]
    : [];

  const items = dayColumns(data, group, now).flatMap((col, i) => {
    const rows = [
      <Widget.List.Item
        key={col.date}
        id={col.date}
        title={col.date === today ? "Сьогодні" : "Завтра"}
        icon={Icon.Calendar}
        accessories={i === 0 ? countdown : []}
        actions={actions}
      />,
      ...col.entries.map((e, j) => entryItem(e, `${col.date}-${j}`, actions)),
    ];
    // Fill the rest of the day's last column so the next day starts a new one.
    const pad = (ROWS_PER_COLUMN - (rows.length % ROWS_PER_COLUMN)) % ROWS_PER_COLUMN;
    for (let k = 0; k < pad; k++) {
      rows.push(<Widget.List.Item key={`${col.date}-pad-${k}`} id={`${col.date}-pad-${k}`} title=" " />);
    }
    return rows;
  });

  return (
    <Widget.List isLoading={isLoading} layout={Widget.List.Layout.Rows} actions={actions}>
      {items.slice(0, 12)}
    </Widget.List>
  );
}
