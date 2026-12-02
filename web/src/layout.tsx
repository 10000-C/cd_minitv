import { t } from "./copy";
import { brand } from "./brand";
import { Settings } from "./Settings";

/** Full web app (the H5 build on its own domain). Anything that leaves the
 * marketing site goes through this constant so the URL is never typed twice. */
export const WEB_APP_URL = brand.h5Url;

/** Operator console. Linked from the footer so the public nav stays clean. */
export const ADMIN_URL = brand.adminUrl;

type NavItem = { label: string; href: string; external?: boolean };

const nav: NavItem[] = [
  { label: "Home", href: "#home" },
  { label: "Shows", href: "#shows" },
  { label: "Free Preview", href: "#preview" },
  { label: "Watch Online", href: WEB_APP_URL, external: true },
  { label: "Premium", href: "#premium" },
  { label: "About", href: "#about" },
  { label: "Download App", href: "#download" },
];

export function SiteHeader() {
  return (
    <header className="site-header">
      <div className="shell header-inner">
        <a className="brand" href="#home">
          <img className="brand-mark" src={brand.logoUrl} alt="" aria-hidden="true" />
          {brand.wordmarkUrl ? <img className="brand-wordmark" src={brand.wordmarkUrl} alt={brand.name} /> : brand.name}
        </a>
        <nav className="site-nav" aria-label={t("Main")}>
          {nav.map((item) => (
            <a
              key={item.label}
              href={item.href}
              className={item.external ? "site-nav-external" : undefined}
              {...(item.external ? { target: "_blank", rel: "noopener noreferrer" } : {})}
            >
              {t(item.label)}
              {item.external && (
                <span className="nav-ext" aria-hidden="true">
                  ↗
                </span>
              )}
            </a>
          ))}
        </nav>
        <Settings />
        <a className="btn btn-primary btn-sm" href="#download">{t("Get the app")}</a>
      </div>
    </header>
  );
}

export function SiteFooter() {
  return (
    <footer className="site-footer">
      <div className="shell">
        <div className="footer-grid">
          <div className="footer-brand">
            <a className="brand" href="#home">
              <img className="brand-mark" src={brand.logoUrl} alt="" aria-hidden="true" />
              {brand.wordmarkUrl ? <img className="brand-wordmark" src={brand.wordmarkUrl} alt={brand.name} /> : brand.name}
            </a>
            <p>{t("Vertical short dramas, built for the phone. Watch free episodes on the web, unlock everything in the app.")}</p>
          </div>
          <div className="footer-col">
            <h4>{t("Product")}</h4>
            <a href="#shows">{t("Shows")}</a>
            <a href="#preview">{t("Free Preview")}</a>
            <a href={WEB_APP_URL} target="_blank" rel="noopener noreferrer">{t("Watch Online ↗")}</a>
            <a href="#premium">{t("Premium")}</a>
            <a href="#download">{t("Download App")}</a>
          </div>
          <div className="footer-col">
            <h4>{t("Company")}</h4>
            <a href="#about">{t("About")}</a>
            {brand.contactHref && <a href={brand.contactHref}>{t("Contact")}</a>}
          </div>
          <div className="footer-col">
            <h4>{t("Legal")}</h4>
            <a href="/terms" onClick={(event) => event.preventDefault()}>{t("Terms")}</a>
            <a href="/privacy.html">{t("Privacy")}</a>
            <a href="/cookies" onClick={(event) => event.preventDefault()}>{t("Cookie Settings")}</a>
          </div>
        </div>
        <div className="footer-bottom">
          <span>© {new Date().getFullYear()} {brand.name}{t(". All rights reserved.")}</span>
          <div className="footer-bottom-meta">
            <span>{t("Prices shown in USD. Subscriptions are billed in the app.")}</span>
            <a
              className="footer-admin"
              href={ADMIN_URL}
              target="_blank"
              rel="noopener noreferrer"
              title={`${brand.name} ${t("Admin")}`}
            >{t("Admin")}<span aria-hidden="true">↗</span>
            </a>
          </div>
        </div>
      </div>
    </footer>
  );
}
