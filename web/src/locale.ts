import { useSyncExternalStore } from "react";
import { type Locale } from "../../shared/locale";
import { loadWebsiteLocale, WEBSITE_LOCALE_KEY } from "./copy";

const EVENT = "website-language-change";

function subscribe(notify: () => void) {
  window.addEventListener(EVENT, notify);
  window.addEventListener("storage", notify);
  return () => {
    window.removeEventListener(EVENT, notify);
    window.removeEventListener("storage", notify);
  };
}

export function setWebsiteLocale(locale: Locale) {
  localStorage.setItem(WEBSITE_LOCALE_KEY, locale);
  window.dispatchEvent(new Event(EVENT));
}

export function useWebsiteLocale() {
  const locale = useSyncExternalStore(subscribe, loadWebsiteLocale, () => "zh-Hant");
  return { locale, setLocale: setWebsiteLocale };
}
