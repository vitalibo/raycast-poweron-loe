import { Action, ActionPanel, Color, Widget, getPreferenceValues } from "@raycast/api";
import { useCachedPromise } from "@raycast/utils";
import { useEffect, useState } from "react";
import { SITE_URL, fetchSchedules } from "../lib/api";
import { formatKyivTime, kyivDate } from "../lib/time";
import { getStatus, nextChange } from "../lib/timeline";

export default function OutageStatus() {
  const { group } = getPreferenceValues<Preferences.Widgets.OutageStatus>();
  const { data, isLoading, error } = useCachedPromise(fetchSchedules, [], {
    keepPreviousData: true,
    // The default failure toast isn't allowed during a widget run.
    onError: () => undefined,
  });

  const [now, setNow] = useState(() => new Date());
  const status = data ? getStatus(data, group, now) : undefined;
  const changeAt = status ? nextChange(status) : undefined;

  // A visible card keeps running: re-render when the status flips.
  useEffect(() => {
    if (!changeAt) return;
    const timer = setTimeout(() => setNow(new Date()), Math.max(0, changeAt.getTime() - Date.now()) + 1000);
    return () => clearTimeout(timer);
  }, [changeAt?.getTime()]);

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
