import { readLocale, type Locale } from "../../shared/locale";
import { simplified, traditional } from "./translations";

export const WEBSITE_LOCALE_KEY = "drama_web_locale";

export function loadWebsiteLocale(): Locale {
  return readLocale(localStorage, WEBSITE_LOCALE_KEY);
}

export function t(text: string, vars: Record<string, string | number> = {}, locale = loadWebsiteLocale()): string {
  const table = locale === "zh-Hant" ? traditional : simplified;
  const translated = locale === "en" ? text : table[text.trim()] ?? text;
  return translated.replace(/\{(\w+)\}/g, (placeholder, name: string) => String(vars[name] ?? placeholder));
}
