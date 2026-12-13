import { Action, ActionPanel, Color, Widget, getPreferenceValues } from "@raycast/api";
import { SITE_URL } from "../lib/api";
import { useNow, useWidgetSchedules } from "../lib/hooks";
import { formatKyivTime, kyivDate } from "../lib/time";
import { getStatus, nextChange } from "../lib/timeline";

export default function OutageStatus() {
  const { group } = getPreferenceValues<Preferences.Widgets.OutageStatus>();
  const { data, isLoading, error } = useWidgetSchedules();
  const now = useNow((n) => (data ? nextChange(getStatus(data, group, n)) : undefined));
  const status = data ? getStatus(data, group, now) : undefined;

  const today = data?.find((d) => d.date === kyivDate(now));
  const actions = (
    <ActionPanel>
      <Action.OpenInBrowser title="Open Poweron.loe.lviv.ua" url={SITE_URL} />
      {today?.imageUrl && <Action.OpenInBrowser title="Open Schedule Image" url={today.imageUrl} />}
    </ActionPanel>
  );

  if (!data) {
    return (
      <Widget.Status
        isLoading={isLoading}
        title={error ? "Не вдалося завантажити графік" : "Завантаження графіка…"}
        subtitle={error ? "Спробую пізніше" : undefined}
        actions={actions}
      />
    );
  }

  if (!status || status.state === "unknown") {
    return (
      <Widget.Status
        isLoading={isLoading}
        title={`Група ${group}: графік невідомий`}
        subtitle={status?.text ?? "LOE ще не опублікувало графік на сьогодні"}
        actions={actions}
      />
    );
  }

  if (status.state === "off") {
    const { start, end } = status.current;
    return (
      <Widget.Timer
        isLoading={isLoading}
        title={`Група ${group}: світла немає`}
        subtitle={`Увімкнуть о ${formatKyivTime(end)}`}
        endsAt={end}
        duration={end.getTime() - start.getTime()}
        color={Color.Red}
        actions={actions}
      />
    );
  }

  if (status.nextOutage) {
    const { start, end } = status.nextOutage;
    return (
      <Widget.Timer
        isLoading={isLoading}
        title={`Група ${group}: світло є`}
        subtitle={`Вимкнуть ${formatKyivTime(start)}–${formatKyivTime(end)}`}
        endsAt={start}
        color={Color.Green}
        actions={actions}
      />
    );
  }

  return (
    <Widget.Status
      isLoading={isLoading}
      title={`Група ${group}: світло є`}
      subtitle="Відключень за графіком немає"
      actions={actions}
    />
  );
}
