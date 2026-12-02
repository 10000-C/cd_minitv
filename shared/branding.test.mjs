import assert from "node:assert/strict";
import { after, test } from "node:test";
import { mkdtempSync, readFileSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { createRequire } from "node:module";
import ts from "../web/node_modules/typescript/lib/typescript.js";

const directory = mkdtempSync(join(tmpdir(), "web-branding-"));
for (const module of ["branding", "branding-html"]) {
  const source = readFileSync(new URL(`./${module}.ts`, import.meta.url), "utf8");
  const { outputText } = ts.transpileModule(source, { compilerOptions: { module: ts.ModuleKind.CommonJS, target: ts.ScriptTarget.ES2020 } });
  writeFileSync(join(directory, `${module}.js`), outputText);
}
const require = createRequire(join(directory, "test.cjs"));
const { createBranding } = require("./branding.js");
const { brandingHtml } = require("./branding-html.js");
after(() => rmSync(directory, { recursive: true, force: true }));

test("missing settings keep neutral assets and no contact or app download", () => {
  const brand = createBranding({}, "/favicon.svg");
  assert.equal(brand.name, "Short dramas");
  assert.equal(brand.logoUrl, "/favicon.svg");
  assert.equal(brand.faviconUrl, "/favicon.svg");
  assert.equal(brand.qrImageUrl, undefined);
  assert.equal(brand.androidApkUrl, undefined);
  assert.equal(brand.iosAppUrl, undefined);
  assert.equal(brand.googlePlayUrl, undefined);
  assert.equal(brand.contactHref, undefined);
});

test("public environment configures names, assets, destinations, operator and contact", () => {
  const brand = createBranding({
    VITE_BRAND_NAME: "  Demo Brand  ",
    VITE_BRAND_LOGO_URL: "https://cdn.example.com/logo.svg",
    VITE_BRAND_FAVICON_URL: "/brand/icon.svg",
    VITE_BRAND_HERO_IMAGE_URL: "/brand/preview.png",
    VITE_BRAND_QR_IMAGE_URL: "/brand/qr.png",
    VITE_CONTACT_EMAIL: "support@example.com",
    VITE_OPERATOR_NAME: "Example Company",
    VITE_BRAND_COLOR: "#123456",
    VITE_H5_URL: "https://watch.example.com",
    VITE_ADMIN_URL: "https://admin.example.com",
    VITE_ANDROID_APK_URL: "/download/app.apk",
    VITE_IOS_APP_URL: "https://apps.apple.com/example",
    VITE_GOOGLE_PLAY_URL: "https://play.google.com/example",
  }, "/fallback.svg");
  assert.equal(brand.name, "Demo Brand");
  assert.equal(brand.logoUrl, "https://cdn.example.com/logo.svg");
  assert.equal(brand.faviconUrl, "/brand/icon.svg");
  assert.equal(brand.heroImageUrl, "/brand/preview.png");
  assert.equal(brand.qrImageUrl, "/brand/qr.png");
  assert.equal(brand.contactHref, "mailto:support%40example.com");
  assert.equal(brand.operatorName, "Example Company");
  assert.equal(brand.color, "#123456");
  assert.equal(brand.h5Url, "https://watch.example.com/");
  assert.equal(brand.adminUrl, "https://admin.example.com/");
  assert.equal(brand.androidApkUrl, "/download/app.apk");
  assert.equal(brand.iosAppUrl, "https://apps.apple.com/example");
  assert.equal(brand.googlePlayUrl, "https://play.google.com/example");
});

test("unsafe public URLs are rejected before rendering links", () => {
  for (const url of ["javascript:alert(1)", "data:text/html,test", "//evil.example.com", "/\\evil.example.com", "https://user:password@example.com"]) {
    assert.throws(() => createBranding({ VITE_ANDROID_APK_URL: url }, "/favicon.svg"), /VITE_ANDROID_APK_URL/);
  }
});

test("invalid email and injected CSS fail with named settings", () => {
  assert.throws(() => createBranding({ VITE_CONTACT_EMAIL: "not-an-email" }, "/favicon.svg"), /VITE_CONTACT_EMAIL/);
  assert.throws(() => createBranding({ VITE_BRAND_COLOR: "red; background: url(test)" }, "/favicon.svg"), /VITE_BRAND_COLOR/);
});

test("static HTML uses the same branding and escapes owner-provided text", () => {
  const plugin = brandingHtml("favicon.svg");
  plugin.configResolved({ base: "/admin/", env: { VITE_BRAND_NAME: 'A & <B> "C"', VITE_OPERATOR_NAME: "Example <Company>", VITE_CONTACT_EMAIL: "hello@example.com" } });
  assert.equal(plugin.transformIndexHtml('<title>__BRAND_NAME__</title><img src="__BRAND_FAVICON_URL__"><p>__BRAND_OPERATOR__ __BRAND_CONTACT__</p>'), '<title>A &amp; &lt;B&gt; &quot;C&quot;</title><img src="/admin/favicon.svg"><p>Example &lt;Company&gt; <a href="mailto:hello%40example.com">hello@example.com</a></p>');
});

test("root environment settings are shared, app overrides win and secrets are excluded", () => {
  const appRoot = join(directory, "web");
  const plugin = brandingHtml("/fallback.svg", (_mode, location) => location === appRoot
    ? { VITE_CONTACT_EMAIL: "app@example.com" }
    : { VITE_BRAND_NAME: "Root Brand", VITE_CONTACT_EMAIL: "root@example.com", RESEND_API_KEY: "private-resend", DATABASE_URL: "private-database", VITE_UNRELATED_SECRET: "not-allowed" });
  const config = plugin.config({ root: appRoot }, { mode: "production" });
  assert.deepEqual(JSON.parse(config.define.__PUBLIC_BRANDING__), { VITE_BRAND_NAME: "Root Brand", VITE_CONTACT_EMAIL: "app@example.com" });
  plugin.configResolved({ base: "/", env: {} });
  assert.equal(plugin.transformIndexHtml("__BRAND_NAME__ __BRAND_CONTACT__"), 'Root Brand <a href="mailto:app%40example.com">app@example.com</a>');
});

test("base-relative assets resolve correctly for the console build prefix", () => {
  const brand = createBranding({ VITE_BRAND_LOGO_URL: "./brand/logo.png", VITE_BRAND_FAVICON_URL: "./brand/favicon-32.png", VITE_BRAND_WORDMARK_URL: "./brand/wordmark.png" }, "/admin/favicon.svg", "/admin/");
  assert.equal(brand.logoUrl, "/admin/brand/logo.png");
  assert.equal(brand.faviconUrl, "/admin/brand/favicon-32.png");
  assert.equal(brand.wordmarkUrl, "/admin/brand/wordmark.png");
});

test("rose-gold theme derives button, highlight and shadow tokens from the supplied color", () => {
  const brand = createBranding({ VITE_BRAND_COLOR: "#B76E79" }, "/favicon.svg");
  assert.equal(brand.color, "#B76E79");
  assert.equal(brand.colorRgb, "183, 110, 121");
  assert.equal(brand.colorStrong, "#925861");
  assert.equal(brand.colorBright, "#c48891");
  const luminance = value => {
    const channels = [1, 3, 5].map(start => parseInt(value.slice(start, start + 2), 16) / 255).map(channel => channel <= 0.04045 ? channel / 12.92 : ((channel + 0.055) / 1.055) ** 2.4);
    return channels.reduce((sum, channel, index) => sum + channel * [0.2126, 0.7152, 0.0722][index], 0);
  };
  assert(1.05 / (luminance(brand.colorStrong) + 0.05) >= 4.5);
});

test("unconfigured static privacy contacts remain explicit placeholders", () => {
  const plugin = brandingHtml("/brand/placeholder.svg");
  plugin.configResolved({ base: "/", env: {} });
  assert.equal(plugin.transformIndexHtml("__BRAND_CONTACT__"), "<span>Contact email pending configuration</span>");
});
