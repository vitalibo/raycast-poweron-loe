import { Action, ActionPanel, Color, Icon, LaunchType, Widget, getPreferenceValues, launchCommand } from "@raycast/api";
import type { ReactElement } from "react";
import { SITE_URL } from "../lib/api";
import { accidentKind, accidentsForBuilding, type Accident } from "../lib/accidents";
import { useNow, useWidgetAccidents, useWidgetSchedules, useWidgetSelection } from "../lib/hooks";
import type { Messages } from "../lib/i18n";
import { strings } from "../lib/strings";
import { formatCountdown, formatDuration, formatKyivTime, kyivDate, nextMinute } from "../lib/time";
import { dayColumns, getStatus, nextChange, nextColumnsChange, type DayEntry } from "../lib/timeline";

/** `rows` lays items out in columns of three, so each day is padded to fill whole columns. */
const ROWS_PER_COLUMN = 3;

/** Every row reads the same: its time on the left, its length on the right; the icon and colour tell the kind. */
const STATE_STYLE = {
  // Not shown: scheduled outages that are over are dropped from the card.
  past: { icon: Icon.CheckCircle, color: Color.SecondaryText, note: "over" },
  now: { icon: Icon.LightBulbOff, color: Color.Red, note: "ongoing" },
  next: { icon: Icon.Circle, color: Color.Orange, note: undefined },
} as const;

/** Emergencies in red; planned work and switching in orange. */
const accidentColor = (a: Accident) => (accidentKind(a).emergency ? Color.Red : Color.Orange);

/** A schedule entry, or an emergency outage at my building listed alongside the schedule's. */
type Entry = DayEntry | ({ kind: "accident" } & Accident);

const startOf = (e: Entry) => (e.kind === "note" ? Infinity : e.start.getTime());

function accidentTooltip(a: Accident, t: Messages): string {
  return [
    t.since(t.kinds[accidentKind(a).id], formatKyivTime(a.start)),
    a.plannedEnd && t.expectedUntil(formatKyivTime(a.plannedEnd)),
    a.comment,
  ]
    .filter(Boolean)
    .join(", ");
}

function entryItem(e: Entry, id: string, group: string, actions: ReactElement, t: Messages): ReactElement {
  if (e.kind === "note") {
    return <Widget.List.Item key={id} id={id} title={e.text} icon={Icon.Minus} actions={actions} />;
  }

  if (e.kind === "accident") {
    const tooltip = accidentTooltip(e, t);
    const until = e.plannedEnd ? `–~${formatKyivTime(e.plannedEnd)}` : "";
    const length = e.plannedEnd ? `~${formatDuration(e.plannedEnd.getTime() - e.start.getTime(), t)}` : t.lasting;
    return (
      <Widget.List.Item
        key={id}
        id={id}
        title={`${formatKyivTime(e.start)}${until}`}
        icon={{ value: { source: Icon.Warning, tintColor: accidentColor(e) }, tooltip }}
        accessories={[{ text: { value: length, color: accidentColor(e) }, tooltip }]}
        actions={actions}
      />
    );
  }

  const style = STATE_STYLE[e.state];
  const span = `${formatKyivTime(e.start)}–${formatKyivTime(e.end)}`;
  const length = formatDuration(e.end.getTime() - e.start.getTime(), t);
  const tooltip = [t.scheduledOutage(group, span, length), style.note && t[style.note]].filter(Boolean).join(", ");
  return (
    <Widget.List.Item
      key={id}
      id={id}
      title={span}
      icon={{ value: { source: style.icon, tintColor: style.color }, tooltip }}
      accessories={[{ text: e.state === "next" ? length : { value: length, color: style.color }, tooltip }]}
      actions={actions}
    />
  );
}

export default function OutageSchedule() {
  const { group: preference } = getPreferenceValues<Preferences.Widgets.OutageSchedule>();
  const t = strings();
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
              title="Open My Address"
              icon={Icon.House}
              onAction={() => launchCommand({ name: "my-address", type: LaunchType.UserInitiated })}
            />
          </ActionPanel>
        }
      >
        <Widget.EmptyState title={t.setAddressTitle} subtitle={t.setAddressSubtitle} />
      </Widget.List>
    );
  }

  if (!data) {
    return (
      <Widget.List isLoading={isLoading} layout={Widget.List.Layout.Rows} actions={actions}>
        <Widget.EmptyState title={error ? t.loadFailed : t.loading} subtitle={error ? t.retryLater : undefined} />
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
                : t.outageOngoing,
            color: accidentColor(accident),
          },
          icon: { source: Icon.Warning, tintColor: accidentColor(accident) },
          tooltip: accidentTooltip(accident, t),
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
            tooltip: (status.state === "off" ? t.untilOn : t.untilOff)(formatKyivTime(changeAt)),
          },
        ]
      : [];

  const items = dayColumns(data, group, now).flatMap((col, i) => {
    const withAccidents: Entry[] =
      col.date === today
        ? [...myAccidents.map((a) => ({ kind: "accident" as const, ...a })), ...col.entries]
        : col.entries;
    // Scheduled outages that are over are dropped; what's left is sorted by start.
    const entries = withAccidents
      .filter((e) => !(e.kind === "outage" && e.state === "past"))
      .sort((a, b) => startOf(a) - startOf(b));
    const rows = [
      <Widget.List.Item
        key={col.date}
        id={col.date}
        title={col.date === today ? t.today : t.tomorrow}
        icon={Icon.Calendar}
        accessories={i === 0 ? countdown : []}
        actions={actions}
      />,
      ...entries.map((e, j) => entryItem(e, `${col.date}-${j}`, group, actions, t)),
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
