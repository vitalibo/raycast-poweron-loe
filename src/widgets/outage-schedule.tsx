import { Action, ActionPanel, Color, Icon, LaunchType, Widget, getPreferenceValues, launchCommand } from "@raycast/api";
import type { ReactElement } from "react";
import { SITE_URL } from "../lib/api";
import { accidentsForBuilding, type Accident } from "../lib/accidents";
import { useNow, useWidgetAccidents, useWidgetSchedules, useWidgetSelection } from "../lib/hooks";
import { formatCountdown, formatDuration, formatKyivTime, kyivDate, nextMinute } from "../lib/time";
import { dayColumns, dropPastToFit, getStatus, nextChange, nextColumnsChange, type DayEntry } from "../lib/timeline";

/** `rows` lays items out in columns of three, so each day is padded to fill whole columns. */
const ROWS_PER_COLUMN = 3;

const STATE_STYLE = {
  past: { icon: Icon.CheckCircle, color: Color.SecondaryText },
  now: { icon: Icon.LightBulbOff, color: Color.Red },
  next: { icon: Icon.Circle, color: Color.Orange },
} as const;

/** A schedule entry, or an emergency outage at my building listed alongside the schedule's. */
type Entry = DayEntry | ({ kind: "accident" } & Accident);

const startOf = (e: Entry) => (e.kind === "note" ? Infinity : e.start.getTime());

function accidentTooltip(a: Accident): string {
  return [
    `Аварійне відключення з ${formatKyivTime(a.start)}`,
    a.plannedEnd && `орієнтовно до ${formatKyivTime(a.plannedEnd)}`,
    a.comment,
  ]
    .filter(Boolean)
    .join(", ");
}

function entryItem(e: Entry, id: string, actions: ReactElement): ReactElement {
  if (e.kind === "accident") {
    const until = e.plannedEnd ? `–~${formatKyivTime(e.plannedEnd)}` : "";
    return (
      <Widget.List.Item
        key={id}
        id={id}
        title={`${formatKyivTime(e.start)}${until}`}
        icon={{ value: { source: Icon.Warning, tintColor: Color.Red }, tooltip: accidentTooltip(e) }}
        accessories={[{ text: { value: "аварійне", color: Color.Red }, tooltip: accidentTooltip(e) }]}
        actions={actions}
      />
    );
  }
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
  const selection = useWidgetSelection(preference);
  const ids = selection.data?.saved?.ids;
  const accidents = useWidgetAccidents(ids);
  const { data, error } = schedules;
  const group = selection.data?.group;
  const isLoading = schedules.isLoading || selection.isLoading || (!!ids && accidents.isLoading);
  // Current outages in the network at my building, beyond the hourly schedule.
  const myAccidents = ids && accidents.data ? accidentsForBuilding(accidents.data, ids.building) : [];
  // With a countdown shown, tick every minute (outages start and end on whole minutes too).
  const now = useNow((n) =>
    myAccidents.length > 0 || (data && group && nextChange(getStatus(data, group, n)))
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
              title="Set My Address"
              icon={Icon.House}
              onAction={() => launchCommand({ name: "set-address", type: LaunchType.UserInitiated })}
            />
          </ActionPanel>
        }
      >
        <Widget.EmptyState title="Вкажіть адресу" subtitle="Група визначиться за нею в Set My Address" />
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
  const accident = myAccidents[0];
  // During an emergency outage there's no power whatever the schedule says: count down to the expected restoration.
  const countdown: Widget.Accessory[] = accident
    ? [
        {
          text: {
            value:
              accident.plannedEnd && accident.plannedEnd > now
                ? formatCountdown(accident.plannedEnd.getTime() - now.getTime())
                : "аварія",
            color: Color.Red,
          },
          icon: { source: Icon.Warning, tintColor: Color.Red },
          tooltip: accidentTooltip(accident),
        },
      ]
    : changeAt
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
    const withAccidents: Entry[] =
      col.date === today
        ? [...myAccidents.map((a) => ({ kind: "accident" as const, ...a })), ...col.entries]
        : col.entries;
    withAccidents.sort((a, b) => startOf(a) - startOf(b));
    // Keep the day in one column under its header: drop outages that are over first.
    const entries = dropPastToFit(withAccidents, ROWS_PER_COLUMN - 1);
    const rows = [
      <Widget.List.Item
        key={col.date}
        id={col.date}
        title={col.date === today ? "Сьогодні" : "Завтра"}
        icon={Icon.Calendar}
        accessories={i === 0 ? countdown : []}
        actions={actions}
      />,
      ...entries.map((e, j) => entryItem(e, `${col.date}-${j}`, actions)),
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
