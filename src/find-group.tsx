import {
  Action,
  ActionPanel,
  Color,
  Icon,
  List,
  Toast,
  getPreferenceValues,
  openExtensionPreferences,
  popToRoot,
  showToast,
} from "@raycast/api";
import { useCachedPromise, usePromise } from "@raycast/utils";
import { fetchBuildings, fetchCities, fetchOtgs, fetchStreets, type Place } from "./lib/address";
import { BY_ADDRESS, clearSavedGroup, loadSavedGroup, saveGroup } from "./lib/group";

function PlaceList(props: {
  title: string;
  placeholder: string;
  places: Place[] | undefined;
  isLoading: boolean;
  next: (p: Place) => React.ReactNode;
  header?: React.ReactNode;
}) {
  return (
    <List isLoading={props.isLoading} navigationTitle={props.title} searchBarPlaceholder={props.placeholder}>
      {props.header}
      <List.Section title={props.title}>
        {props.places?.map((p) => (
          <List.Item
            key={p.id}
            title={p.name}
            actions={
              <ActionPanel>
                <Action.Push title="Choose" icon={Icon.ChevronRight} target={props.next(p)} />
              </ActionPanel>
            }
          />
        ))}
      </List.Section>
    </List>
  );
}

export default function FindGroup() {
  const { data, isLoading } = useCachedPromise(fetchOtgs, []);
  const saved = usePromise(loadSavedGroup, []);

  const header = saved.data && (
    <List.Section title="Збережена група">
      <List.Item
        title={`Група ${saved.data.group}`}
        subtitle={saved.data.address}
        icon={{ source: Icon.House, tintColor: Color.Blue }}
        actions={
          <ActionPanel>
            <Action
              title="Clear Saved Group"
              icon={Icon.Trash}
              style={Action.Style.Destructive}
              onAction={async () => {
                await clearSavedGroup();
                await saved.revalidate();
              }}
            />
          </ActionPanel>
        }
      />
    </List.Section>
  );

  return (
    <PlaceList
      title="Громада"
      placeholder="Пошук громади (ОТГ), напр. Львівська"
      places={data}
      isLoading={isLoading || saved.isLoading}
      header={header}
      next={(otg) => <Cities otg={otg} />}
    />
  );
}

function Cities({ otg }: { otg: Place }) {
  const { data, isLoading } = useCachedPromise(fetchCities, [otg.id]);
  return (
    <PlaceList
      title={otg.name}
      placeholder="Пошук населеного пункту"
      places={data}
      isLoading={isLoading}
      next={(city) => <Streets city={city} />}
    />
  );
}

function Streets({ city }: { city: Place }) {
  const { data, isLoading } = useCachedPromise(fetchStreets, [city.id]);
  return (
    <PlaceList
      title={city.name}
      placeholder="Пошук вулиці"
      places={data}
      isLoading={isLoading}
      next={(street) => <Buildings city={city} street={street} />}
    />
  );
}

function Buildings({ city, street }: { city: Place; street: Place }) {
  const { data, isLoading } = useCachedPromise(fetchBuildings, [city.id, street.id]);
  const { group: preference } = getPreferenceValues<Preferences.FindGroup>();

  async function use(group: string, building: string) {
    await saveGroup({ group, address: `${city.name}, ${street.name}, ${building}` });
    if (preference === BY_ADDRESS) {
      await showToast({ style: Toast.Style.Success, title: `Група ${group} збережена` });
    } else {
      await showToast({
        style: Toast.Style.Success,
        title: `Група ${group} збережена`,
        message: "Щоб віджет її використовував, оберіть «By Address» в налаштуваннях",
        primaryAction: { title: "Open Preferences", onAction: () => openExtensionPreferences() },
      });
    }
    await popToRoot();
  }

  return (
    <List isLoading={isLoading} navigationTitle={street.name} searchBarPlaceholder="Номер будинку">
      {data?.length === 0 && <List.EmptyView title="Будинків не знайдено" />}
      {data?.map((b) => (
        <List.Item
          key={b.name}
          title={b.name}
          icon={Icon.Building}
          accessories={b.groups.map((g) => ({ tag: { value: `Група ${g}`, color: Color.Orange } }))}
          actions={
            <ActionPanel>
              {b.groups.map((g) => (
                <Action
                  key={g}
                  title={b.groups.length > 1 ? `Use Group ${g}` : "Use This Group"}
                  icon={Icon.CheckCircle}
                  onAction={() => use(g, b.name)}
                />
              ))}
            </ActionPanel>
          }
        />
      ))}
    </List>
  );
}
