import { useEffect } from "react";
import { createRoot } from "react-dom/client";
import { brand } from "./brand";
import { Settings } from "./Settings";
import { t } from "./copy";
import { useWebsiteLocale } from "./locale";

function PrivacySettings() {
  const { locale } = useWebsiteLocale();
  useEffect(() => {
    document.documentElement.lang = locale;
    document.title = `${t("Privacy")} · ${brand.name}`;
    document.querySelectorAll<HTMLElement>("[data-policy-locale]").forEach(article => {
      const language = article.dataset.policyLocale;
      article.hidden = language !== locale;
      article.querySelectorAll("span").forEach(span => {
        if (span.textContent === "Contact email pending configuration") {
          span.textContent = language === "zh-Hant" ? "聯絡信箱尚待設定" : language === "zh" ? "联系邮箱尚待设置" : span.textContent;
        }
      });
      const operator = article.querySelector("[data-policy-operator]");
      if (operator && brand.operatorName === "Operator pending configuration") {
        operator.textContent = language === "zh-Hant" ? "營運主體尚待設定" : "运营主体尚待设置";
      }
    });
    const back = document.querySelector("[data-policy-back]");
    const home = document.querySelector("[data-policy-home]");
    const footer = document.querySelector("[data-policy-footer]");
    if (back) back.textContent = t("← Back to home");
    if (home) home.textContent = t("Home");
    if (footer) footer.textContent = `© ${new Date().getFullYear()} ${brand.name}${t(". All rights reserved.")}`;
  }, [locale]);
  return <Settings />;
}

const root = document.getElementById("privacy-settings");
if (root) createRoot(root).render(<PrivacySettings />);
