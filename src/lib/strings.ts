import { getPreferenceValues } from "@raycast/api";
import { messagesFor, type Messages } from "./i18n";

/** The texts in the language chosen in the extension's preferences. */
export function strings(): Messages {
  return messagesFor(getPreferenceValues<ExtensionPreferences>().language);
}
