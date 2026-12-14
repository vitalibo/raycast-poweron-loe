import type { AccidentKindId } from "./accidents";

/** The "Language" preference. Names from LOE (streets, cities) stay as LOE writes them. */
export type Lang = "uk" | "en";

const uk = {
  today: "Сьогодні",
  tomorrow: "Завтра",
  weekdays: ["нд", "пн", "вт", "ср", "чт", "пт", "сб"],
  hours: (h: number) => `${h} год`,
  minutes: (m: number) => `${m} хв`,

  // Widget
  setAddressTitle: "Вкажіть адресу",
  setAddressSubtitle: "Група визначиться за нею в Set My Address",
  loadFailed: "Не вдалося завантажити графік",
  retryLater: "Спробую пізніше",
  loading: "Завантаження графіка…",
  untilOn: (at: string) => `До ввімкнення о ${at}`,
  untilOff: (at: string) => `До вимкнення о ${at}`,
  outageOngoing: "аварія",
  lasting: "триває",
  scheduledOutage: (group: string, span: string, length: string) =>
    `Планове відключення за графіком, група ${group}: ${span}, ${length}`,
  over: "вже минуло",
  ongoing: "триває зараз",
  since: (label: string, at: string) => `${label} з ${at}`,
  expectedUntil: (at: string) => `орієнтовно до ${at}`,

  // Outage Schedule
  scheduleFor: (date: string) => `Графік на ${date}`,
  noImage: "LOE не опублікувало картинку для цього дня.",
  notPublished: "Графік ще не опубліковано.",
  scheduleTitle: "Графік відключень",

  // Set My Address
  myAddress: "Моя адреса",
  otg: "Громада",
  otgSearch: "Пошук громади",
  city: "Населений пункт",
  citySearch: "Пошук населеного пункту",
  street: "Вулиця",
  streetSearch: "Пошук вулиці",
  building: "Будинок",
  buildingSearch: "Номер будинку",
  group: "Група",
  outageSchedule: "Графік відключень",
  /** Today's outages of the group, e.g. "08:00–11:30, 18:30–22:00 (Група 3.1)". */
  withGroup: (text: string, group: string) => `${text} (Група ${group})`,
  noScheduledOutages: "Без відключень",
  noScheduleToday: "Графік на сьогодні ще не опубліковано",
  outagesNow: "Відключення зараз",
  checking: "Перевіряю…",
  noOutagesNow: "Зараз відключень немає",
  accidentSpan: (label: string, from: string, to?: string) => `${label} з ${from}${to ? ` до ~${to}` : ""}`,
  pickBuilding: "Оберіть будинок",
  saved: (group: string) => `Збережено: група ${group}`,
  chooseByAddress: "Щоб віджет її використовував, оберіть «By Address» в налаштуваннях",

  kinds: {
    "emergency-schedule": "Графік аварійних відключень",
    "hourly-schedule": "Графік погодинних відключень",
    "special-emergency-schedule": "Спеціальний графік аварійних відключень",
    planned: "Планове вимкнення",
    switching: "Оперативні перемикання",
    "possible-emergency": "Можливе аварійне вимкнення",
    emergency: "Аварійне вимкнення",
  } satisfies Record<AccidentKindId, string>,
};

export type Messages = typeof uk;

const en: Messages = {
  today: "Today",
  tomorrow: "Tomorrow",
  weekdays: ["Sun", "Mon", "Tue", "Wed", "Thu", "Fri", "Sat"],
  hours: (h) => `${h}h`,
  minutes: (m) => `${m}m`,

  setAddressTitle: "Set your address",
  setAddressSubtitle: "Your group is found by it in Set My Address",
  loadFailed: "Couldn't load the schedule",
  retryLater: "Will try again later",
  loading: "Loading the schedule…",
  untilOn: (at) => `Power back at ${at}`,
  untilOff: (at) => `Power off at ${at}`,
  outageOngoing: "outage",
  lasting: "ongoing",
  scheduledOutage: (group, span, length) => `Scheduled outage, group ${group}: ${span}, ${length}`,
  over: "over",
  ongoing: "happening now",
  since: (label, at) => `${label} since ${at}`,
  expectedUntil: (at) => `expected until ${at}`,

  scheduleFor: (date) => `Schedule for ${date}`,
  noImage: "LOE hasn't published a picture for this day.",
  notPublished: "The schedule isn't published yet.",
  scheduleTitle: "Outage Schedule",

  myAddress: "My Address",
  otg: "Community",
  otgSearch: "Search communities",
  city: "City or village",
  citySearch: "Search cities and villages",
  street: "Street",
  streetSearch: "Search streets",
  building: "Building",
  buildingSearch: "Building number",
  group: "Group",
  outageSchedule: "Outage schedule",
  withGroup: (text, group) => `${text} (Group ${group})`,
  noScheduledOutages: "No outages",
  noScheduleToday: "Today's schedule isn't published yet",
  outagesNow: "Outages now",
  checking: "Checking…",
  noOutagesNow: "No outages now",
  accidentSpan: (label, from, to) => `${label} from ${from}${to ? ` to ~${to}` : ""}`,
  pickBuilding: "Pick a building",
  saved: (group) => `Saved: group ${group}`,
  chooseByAddress: "For the widget to use it, choose “By Address” in the preferences",

  kinds: {
    "emergency-schedule": "Emergency outage schedule",
    "hourly-schedule": "Hourly outage schedule",
    "special-emergency-schedule": "Special emergency outage schedule",
    planned: "Planned outage",
    switching: "Switching operations",
    "possible-emergency": "Possible emergency outage",
    emergency: "Emergency outage",
  },
};

/** English unless Ukrainian is chosen. */
export function messagesFor(lang: string | undefined): Messages {
  return lang === "uk" ? uk : en;
}
