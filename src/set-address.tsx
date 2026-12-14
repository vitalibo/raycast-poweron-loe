import {
  Action,
  ActionPanel,
  Form,
  Icon,
  Toast,
  getPreferenceValues,
  openExtensionPreferences,
  popToRoot,
  showToast,
} from "@raycast/api";
import { useCachedPromise, usePromise } from "@raycast/utils";
import { useEffect, useState } from "react";
import { accidentKind, accidentsForBuilding, fetchStreetAccidents } from "./lib/accidents";
import { fetchBuildings, fetchCities, fetchOtgs, fetchStreets, type Place } from "./lib/address";
import { BY_ADDRESS, loadSavedGroup, saveGroup } from "./lib/group";
import { strings } from "./lib/strings";
import { fetchSchedules } from "./lib/api";
import { formatKyivTime } from "./lib/time";
import { dayColumns } from "./lib/timeline";

/** Picked first when nothing is saved yet. */
const DEFAULT_OTG = "Львівська";
const DEFAULT_CITY = "Львів";

const NONE = "";
const nameOf = (places: Place[] | undefined, id: string) => places?.find((p) => String(p.id) === id)?.name;

function PlaceDropdown(props: {
  id: string;
  title: string;
  places: Place[] | undefined;
  isLoading: boolean;
  value: string;
  onChange: (value: string) => void;
  placeholder: string;
}) {
  return (
    <Form.Dropdown
      id={props.id}
      title={props.title}
      value={props.value}
      onChange={props.onChange}
      isLoading={props.isLoading}
      placeholder={props.placeholder}
    >
      <Form.Dropdown.Item value={NONE} title="—" />
      {props.places?.map((p) => (
        <Form.Dropdown.Item key={p.id} value={String(p.id)} title={p.name} />
      ))}
    </Form.Dropdown>
  );
}

export default function SetAddress() {
  const { group: preference } = getPreferenceValues<Preferences.SetAddress>();
  const t = strings();
  const saved = usePromise(loadSavedGroup, []);
  const [otg, setOtg] = useState(NONE);
  const [city, setCity] = useState(NONE);
  const [street, setStreet] = useState(NONE);
  const [building, setBuilding] = useState(NONE);
  const [group, setGroup] = useState(NONE);
  const [prefilled, setPrefilled] = useState(false);

  const otgs = useCachedPromise(fetchOtgs, []);
  const cities = useCachedPromise(fetchCities, [Number(otg)], { execute: otg !== NONE });
  const streets = useCachedPromise(fetchStreets, [Number(city)], { execute: city !== NONE });
  const buildings = useCachedPromise(fetchBuildings, [Number(city), Number(street)], {
    execute: city !== NONE && street !== NONE,
  });
  const accidents = useCachedPromise(fetchStreetAccidents, [Number(otg), Number(city), Number(street)], {
    execute: otg !== NONE && city !== NONE && street !== NONE,
  });

  // Start from the saved address, or from Львів when there's none.
  useEffect(() => {
    if (prefilled || saved.isLoading || !otgs.data) return;
    const ids = saved.data?.ids;
    if (ids) {
      setOtg(String(ids.otgId));
      setCity(String(ids.cityId));
      setStreet(String(ids.streetId));
      setBuilding(ids.building);
      setGroup(saved.data?.group ?? NONE);
    } else {
      const lviv = otgs.data.find((o) => o.name === DEFAULT_OTG);
      if (lviv) setOtg(String(lviv.id));
    }
    setPrefilled(true);
  }, [prefilled, saved.isLoading, saved.data, otgs.data]);

  useEffect(() => {
    if (city !== NONE || saved.data?.ids || nameOf(otgs.data, otg) !== DEFAULT_OTG) return;
    const lviv = cities.data?.find((c) => c.name === DEFAULT_CITY);
    if (lviv) setCity(String(lviv.id));
  }, [cities.data]);

  // Changing a field clears the ones that depend on it.
  const pickOtg = (v: string) => v !== otg && (setOtg(v), setCity(NONE), setStreet(NONE), setBuilding(NONE));
  const pickCity = (v: string) => v !== city && (setCity(v), setStreet(NONE), setBuilding(NONE));
  const pickStreet = (v: string) => v !== street && (setStreet(v), setBuilding(NONE));

  const chosen = buildings.data?.find((b) => b.name === building);
  useEffect(() => {
    if (chosen && !chosen.groups.includes(group)) setGroup(chosen.groups[0]);
  }, [chosen?.name]);

  const mine = chosen && accidents.data ? accidentsForBuilding(accidents.data, chosen.name) : undefined;
  const accidentText =
    mine === undefined
      ? accidents.isLoading
        ? t.checking
        : ""
      : mine.length === 0
        ? t.noOutagesNow
        : mine
            .map((a) =>
              t.accidentSpan(
                t.kinds[accidentKind(a).id],
                formatKyivTime(a.start),
                a.plannedEnd && formatKyivTime(a.plannedEnd),
              ),
            )
            .join("; ");

  const schedules = useCachedPromise(fetchSchedules, [], { keepPreviousData: true });

  /** Today's outages of the chosen group, e.g. "08:00–11:30, 18:30–22:00". */
  function todayText(): string {
    if (!schedules.data) return schedules.isLoading ? t.checking : "—";
    const [today] = dayColumns(schedules.data, group, new Date());
    if (!schedules.data.some((d) => d.date === today.date)) return t.noScheduleToday;
    if (today.entries.length === 0) return t.noScheduledOutages;
    return today.entries
      .map((e) => (e.kind === "note" ? e.text : `${formatKyivTime(e.start)}–${formatKyivTime(e.end)}`))
      .join(", ");
  }

  async function submit() {
    if (!chosen || !group) {
      await showToast({ style: Toast.Style.Failure, title: t.pickBuilding });
      return;
    }
    const address = [nameOf(cities.data, city), nameOf(streets.data, street), chosen.name].join(", ");
    await saveGroup({
      group,
      ids: { otgId: Number(otg), cityId: Number(city), streetId: Number(street), building: chosen.name },
    });
    if (preference === BY_ADDRESS) {
      await showToast({ style: Toast.Style.Success, title: t.saved(group), message: address });
    } else {
      await showToast({
        style: Toast.Style.Success,
        title: t.saved(group),
        message: t.chooseByAddress,
        primaryAction: { title: "Open Preferences", onAction: () => openExtensionPreferences() },
      });
    }
    await popToRoot();
  }

  return (
    <Form
      isLoading={saved.isLoading || otgs.isLoading}
      navigationTitle={t.myAddress}
      actions={
        <ActionPanel>
          <Action.SubmitForm title="Save Address" icon={Icon.House} onSubmit={submit} />
        </ActionPanel>
      }
    >
      <PlaceDropdown
        id="otg"
        title={t.otg}
        placeholder={t.otgSearch}
        places={otgs.data}
        isLoading={otgs.isLoading}
        value={otg}
        onChange={pickOtg}
      />
      <PlaceDropdown
        id="city"
        title={t.city}
        placeholder={t.citySearch}
        places={cities.data}
        isLoading={cities.isLoading}
        value={city}
        onChange={pickCity}
      />
      <PlaceDropdown
        id="street"
        title={t.street}
        placeholder={t.streetSearch}
        places={streets.data}
        isLoading={streets.isLoading}
        value={street}
        onChange={pickStreet}
      />
      <Form.Dropdown
        id="building"
        title={t.building}
        placeholder={t.buildingSearch}
        value={building}
        onChange={setBuilding}
        isLoading={buildings.isLoading}
      >
        <Form.Dropdown.Item value={NONE} title="—" />
        {buildings.data?.map((b) => (
          <Form.Dropdown.Item key={b.name} value={b.name} title={b.name} />
        ))}
      </Form.Dropdown>
      {chosen && chosen.groups.length > 1 && (
        <Form.Dropdown id="group" title={t.group} value={group} onChange={setGroup}>
          {chosen.groups.map((g) => (
            <Form.Dropdown.Item key={g} value={g} title={g} />
          ))}
        </Form.Dropdown>
      )}
      <Form.Separator />
      <Form.Description title={t.outageSchedule} text={chosen && group ? t.withGroup(todayText(), group) : "—"} />
      {chosen && <Form.Description title={t.outagesNow} text={accidentText || "—"} />}
    </Form>
  );
}
