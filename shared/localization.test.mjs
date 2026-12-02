import assert from "node:assert/strict";
import { after, beforeEach, test } from "node:test";
import { existsSync, mkdirSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { dirname, join } from "node:path";
import { createRequire } from "node:module";
import ts from "../web/node_modules/typescript/lib/typescript.js";

const directory = mkdtempSync(join(tmpdir(), "ui-localization-"));
for (const name of ["shared/locale", "h5/src/copy-traditional", "h5/src/copy", "h5/src/format", "web/src/translations", "web/src/copy"]) {
  const input = new URL(`../${name}.ts`, import.meta.url);
  if (!existsSync(input)) continue;
  const { outputText } = ts.transpileModule(readFileSync(input, "utf8"), { compilerOptions: { module: ts.ModuleKind.CommonJS, target: ts.ScriptTarget.ES2021 } });
  const destination = join(directory, `${name}.js`);
  mkdirSync(dirname(destination), { recursive: true });
  writeFileSync(destination, outputText);
}
const storage = new Map();
globalThis.localStorage = { getItem: key => storage.get(key) ?? null, setItem: (key, value) => storage.set(key, value) };
const require = createRequire(join(directory, "test.cjs"));
const copy = require("./h5/src/copy.js");
const { formatCount } = require("./h5/src/format.js");
const web = require("./web/src/copy.js");
const localeHelpers = require("./shared/locale.js");
const traditional = require("./h5/src/copy-traditional.js").default;
beforeEach(() => storage.clear());
after(() => rmSync(directory, { recursive: true, force: true }));

test("H5 defaults to Traditional Chinese for a new visitor", () => {
  assert.equal(copy.loadLocale(), "zh-Hant");
});

test("Traditional Chinese renders real login, settings and comment translations", () => {
  assert.equal(copy.t("zh-Hant", "sign_in"), "登入");
  assert.equal(copy.t("zh-Hant", "me_settings"), "設定");
  assert.equal(copy.t("zh-Hant", "comments"), "留言");
  assert.equal(copy.t("zh-Hant", "all_episodes", { count: 12 }), "全部 12 集");
});

test("saved Traditional, Simplified and English choices survive reload", () => {
  for (const locale of ["zh-Hant", "zh", "en"]) {
    copy.saveLocale(locale);
    assert.equal(copy.loadLocale(), locale);
  }
});

test("unknown saved locales fall back to Traditional, without breaking existing Chinese", () => {
  storage.set("minitv_h5_locale", "invalid");
  assert.equal(copy.loadLocale(), "zh-Hant");
  assert.equal(copy.t("zh", "sign_in"), "登录");
  assert.equal(copy.t("en", "sign_in"), "Sign in");
});

test("Traditional count units and known home floors are not English or Simplified", () => {
  assert.equal(formatCount(12000, "zh-Hant"), "1.2萬");
  assert.equal(formatCount(12000, "zh"), "1.2万");
  assert.equal(copy.floorName("猜你喜欢", "zh-Hant"), "為你推薦");
});

test("website defaults to Traditional and preserves its own language preference", () => {
  assert.equal(web.loadWebsiteLocale(), "zh-Hant");
  assert.equal(web.t("Home"), "首頁");
  assert.equal(web.t("Watch free episodes"), "免費試看");
  storage.set(web.WEBSITE_LOCALE_KEY, "en");
  assert.equal(web.loadWebsiteLocale(), "en");
  assert.equal(web.t("Watch free episodes"), "Watch free episodes");
  storage.set(web.WEBSITE_LOCALE_KEY, "zh");
  assert.equal(web.t("Home"), "首页");
  assert.equal(copy.loadLocale(), "zh-Hant");
});

test("website translates dynamic counts and settings labels without losing variables", () => {
  assert.equal(web.t("{count} free episodes", { count: 4 }), "4 集免費試看");
  assert.equal(web.t("Play EP {number} free", { number: 3 }), "免費播放第 3 集");
  assert.equal(web.t("Settings"), "設定");
  assert.equal(web.t("Close"), "關閉");
});

test("all H5 Traditional entries cover the English keys and preserve interpolation variables", () => {
  const source = ts.createSourceFile("copy.ts", readFileSync(new URL("../h5/src/copy.ts", import.meta.url), "utf8"), ts.ScriptTarget.Latest, true);
  let english;
  for (const statement of source.statements) if (ts.isVariableStatement(statement)) for (const declaration of statement.declarationList.declarations) {
    if (declaration.name.getText(source) === "en") english = Object.fromEntries(declaration.initializer.properties.map(property => [property.name.text, property.initializer.text]));
  }
  assert.deepEqual(Object.keys(traditional).sort(), Object.keys(english).sort());
  for (const [key, value] of Object.entries(english)) {
    assert.deepEqual((traditional[key].match(/\{\w+\}/g) || []).sort(), (value.match(/\{\w+\}/g) || []).sort(), key);
  }
});

test("Traditional dates and backend config locale remain compatible", () => {
  assert.equal(localeHelpers.dateLocale("zh-Hant"), "zh-TW");
  assert.equal(localeHelpers.dateLocale("zh"), "zh-CN");
  assert.equal(localeHelpers.dateLocale("en"), "en-US");
  assert.equal(localeHelpers.apiLocale("zh-Hant"), "zh");
  assert.equal(localeHelpers.apiLocale("en"), "en");
});
