import { useRef } from "react";
import { LOCALES } from "../../shared/locale";
import { t } from "./copy";
import { useWebsiteLocale } from "./locale";
import "./settings.css";

export function Settings() {
  const dialog = useRef<HTMLDialogElement>(null);
  const { locale, setLocale } = useWebsiteLocale();
  return (
    <>
      <button type="button" className="settings-trigger" aria-label={t("Settings")} onClick={() => dialog.current?.showModal()}>
        <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" aria-hidden="true">
          <path d="m9 3-1 3-3 1-2 5 2 5 3 1 1 3h6l1-3 3-1 2-5-2-5-3-1-1-3Z" />
          <circle cx="12" cy="12" r="3" />
        </svg>
        {t("Settings")}
      </button>
      <dialog ref={dialog} className="site-settings" aria-label={t("Settings")}>
        <button className="settings-close" type="button" aria-label={t("Close")} onClick={() => dialog.current?.close()}>×</button>
        <h2>{t("Settings")}</h2>
        <p>{t("Language")}</p>
        <div className="language-choices" role="group" aria-label={t("Language")}>
          {LOCALES.map(option => (
            <button key={option.value} type="button" aria-pressed={locale === option.value} onClick={() => setLocale(option.value)}>
              {option.label}
            </button>
          ))}
        </div>
      </dialog>
    </>
  );
}
