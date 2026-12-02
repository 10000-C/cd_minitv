import { resolve } from "node:path";
import { createBranding, type BrandingEnv } from "./branding";

type EnvLoader = (mode: string, directory: string, prefix: string) => Record<string, string>;

const keys: (keyof BrandingEnv)[] = [
  "VITE_BRAND_NAME", "VITE_BRAND_LOGO_URL", "VITE_BRAND_WORDMARK_URL", "VITE_BRAND_FAVICON_URL",
  "VITE_BRAND_TOUCH_ICON_URL", "VITE_BRAND_HERO_IMAGE_URL", "VITE_BRAND_QR_IMAGE_URL", "VITE_BRAND_COLOR", "VITE_OPERATOR_NAME",
  "VITE_CONTACT_EMAIL", "VITE_H5_URL", "VITE_ADMIN_URL", "VITE_ANDROID_APK_URL", "VITE_IOS_APP_URL", "VITE_GOOGLE_PLAY_URL",
];

function publicSettings(env: BrandingEnv): BrandingEnv {
  return Object.fromEntries(keys.filter(key => env[key] !== undefined).map(key => [key, env[key]]));
}

function escapeHtml(value: string): string {
  return value.replace(/[&<>"']/g, character => {
    switch (character) {
      case "&": return "&amp;";
      case "<": return "&lt;";
      case ">": return "&gt;";
      case '"': return "&quot;";
      case "'": return "&#39;";
      default: return character;
    }
  });
}

export function brandingHtml(fallbackIconUrl: string, loadEnv?: EnvLoader) {
  let settings: BrandingEnv = {};
  let brand = createBranding(settings, fallbackIconUrl);
  return {
    name: "public-branding-html",
    config(config: { root?: string }, environment: { mode: string }) {
      const appRoot = resolve(config.root || process.cwd());
      settings = loadEnv ? publicSettings({
        ...loadEnv(environment.mode, resolve(appRoot, ".."), "VITE_"),
        ...loadEnv(environment.mode, appRoot, "VITE_"),
      }) : {};
      createBranding(settings, fallbackIconUrl);
      return { define: { __PUBLIC_BRANDING__: JSON.stringify(settings) } };
    },
    configResolved(config: { env: BrandingEnv; base: string }) {
      const fallback = fallbackIconUrl.startsWith("/") ? fallbackIconUrl : `${config.base}${fallbackIconUrl}`;
      brand = createBranding({ ...settings, ...publicSettings(config.env) }, fallback, config.base);
    },
    transformIndexHtml(html: string): string {
      const values: Record<string, string> = {
        __BRAND_NAME__: escapeHtml(brand.name),
        __BRAND_LOGO_URL__: escapeHtml(brand.logoUrl),
        __BRAND_FAVICON_URL__: escapeHtml(brand.faviconUrl),
        __BRAND_TOUCH_ICON_URL__: escapeHtml(brand.touchIconUrl),
        __BRAND_WORDMARK__: brand.wordmarkUrl
          ? `<img src="${escapeHtml(brand.wordmarkUrl)}" alt="${escapeHtml(brand.name)}" style="width:132px;height:28px;object-fit:contain">`
          : escapeHtml(brand.name),
        __BRAND_OPERATOR__: escapeHtml(brand.operatorName),
        __BRAND_COLOR__: escapeHtml(brand.color),
        __BRAND_CSS__: `--accent:${brand.color};--accent-bright:${brand.colorBright};--accent-strong:${brand.colorStrong};--accent-soft:${brand.colorSoft};--accent-border:${brand.colorBorder};--accent-muted:${brand.colorMuted};--brand-rgb:${brand.colorRgb};--red:${brand.color}`,
        __BRAND_CONTACT__: brand.contactHref
          ? `<a href="${escapeHtml(brand.contactHref)}">${escapeHtml(brand.contactEmail)}</a>`
          : "<span>Contact email pending configuration</span>",
      };
      return html.replace(/__[A-Z_]+__/g, token => values[token] ?? token);
    },
  };
}
