export type Locale = "en" | "zh" | "zh-Hant";

export const LOCALES: { value: Locale; label: string }[] = [
  { value: "zh-Hant", label: "繁體中文" },
  { value: "zh", label: "简体中文" },
  { value: "en", label: "English" },
];

export function readLocale(storage: Pick<Storage, "getItem">, key: string): Locale {
  const saved = storage.getItem(key);
  return saved === "en" || saved === "zh" || saved === "zh-Hant" ? saved : "zh-Hant";
}

export function dateLocale(locale: Locale): string {
  return locale === "en" ? "en-US" : locale === "zh-Hant" ? "zh-TW" : "zh-CN";
}

export function apiLocale(locale: Locale): "en" | "zh" {
  return locale === "en" ? "en" : "zh";
}
