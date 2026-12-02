import { t } from "./copy";
import { useEffect, useState } from "react";

import { fetchPreviewCatalog, PreviewCatalog, PreviewDrama } from "./api";
import { PosterImage, formatPlays } from "./ui";

/**
 * Website trial surface: public data only - for every category the first few
 * shows that have free episodes. Free episodes play here; locked episodes and
 * "view all" send users to the app.
 */
function PreviewCard({ drama }: { drama: PreviewDrama }) {
  const locked = Math.max(0, drama.episode_count - drama.free_playable_count);
  const meta = [
    drama.tags.slice(0, 2).join(" · "),
    drama.play_count > 0 ? t("{count} plays", { count: formatPlays(drama.play_count) }) : "",
  ]
    .filter(Boolean)
    .join(" · ");
  return (
    <a className="poster preview-card" href={`#watch/${drama.id}`}>
      <span className="poster-frame">
        <PosterImage src={drama.cover_url} alt={`${drama.title} cover`} />
        <span className="preview-badge">
          {drama.free_playable_count === 1 ? t("1 free episode") : t("{count} free episodes", { count: drama.free_playable_count })}
        </span>
        <span className="poster-overlay">
          <span className="poster-overlay-play">{t("▶ Watch free")}</span>
          {locked > 0 && (
            <span className="poster-overlay-note">
              {t("{count} locked episodes in the app", { count: locked })}</span>
          )}
        </span>
      </span>
      <span className="poster-title">{drama.title}</span>
      {meta && <span className="poster-meta">{meta}</span>}
    </a>
  );
}

export default function PreviewPage() {
  const [data, setData] = useState<PreviewCatalog | null>(null);
  const [error, setError] = useState("");

  const load = () => {
    setError("");
    fetchPreviewCatalog()
      .then(setData)
      .catch(() => setError("Could not load the free preview. Check the local API and retry."));
  };

  useEffect(() => {
    load();
  }, []);

  const loading = !data && !error;
  // Categories only surface as their own row when they can fill it; single-show
  // genres still reach viewers through the "All shows" row.
  const rows = (data?.categories ?? []).filter((category) => category.id === 0 || category.total >= 2);

  return (
    <main className="preview-page">
      <section className="section preview-hero">
        <div className="shell">
          <a className="back-link" href="#home">{t("← Back to home")}</a>
          <span className="eyebrow">{t("Free Preview")}</span>
          <h1>{t("Watch free episodes online")}</h1>
          <p className="section-sub preview-lede">{t("The first {count} shows in every category stream free right here in your browser. Paid episodes and the full library unlock in the app.", { count: data?.limit ?? 7 })}</p>
          <ul className="preview-notes">
            <li>
              <span className="preview-note-icon" aria-hidden="true">
                ▶
              </span>{t("Free episodes play instantly — no account needed")}</li>
            <li>
              <span className="preview-note-icon" aria-hidden="true">
                🔒
              </span>{t("Paid episodes stay in the app")}</li>
            <li>
              <span className="preview-note-icon" aria-hidden="true">
                ↓
              </span>{t("Download the app to watch every episode")}</li>
          </ul>
        </div>
      </section>

      {error && (
        <div className="shell">
          <div className="error-banner">
            <span>{t(error)}</span>
            <button type="button" className="btn btn-ghost btn-sm" onClick={load}>{t("Retry")}</button>
          </div>
        </div>
      )}

      {loading &&
        Array.from({ length: 3 }, (_, row) => (
          <section className="section preview-row" key={row}>
            <div className="shell">
              <div className="section-head">
                <div>
                  <span className="skeleton preview-heading-skeleton" />
                </div>
              </div>
              <div className="poster-grid preview-grid">
                {Array.from({ length: 6 }, (_, index) => (
                  <div className="poster" key={index}>
                    <span className="skeleton poster-skeleton" />
                    <span className="skeleton poster-title-skeleton" />
                  </div>
                ))}
              </div>
            </div>
          </section>
        ))}

      {!loading &&
        !error &&
        rows.map((category) => (
          <section className="section preview-row" key={category.id}>
            <div className="shell">
              <div className="section-head">
                <div>
                  <h2>{category.id === 0 ? t("All shows") : category.name}</h2>
                  <p className="section-sub">
                    {category.total > category.dramas.length
                      ? t("Showing the first {shown} of {total} shows — the rest are in the app", { shown: category.dramas.length, total: category.total })
                      : t("{count} shows with free episodes", { count: category.total })}
                  </p>
                </div>
                <a className="text-link" href="#download">{t("View all in the app →")}</a>
              </div>
              <div className="poster-grid preview-grid">
                {category.dramas.map((drama) => (
                  <PreviewCard key={drama.id} drama={drama} />
                ))}
              </div>
            </div>
          </section>
        ))}

      {!loading && !error && rows.length === 0 && (
        <div className="shell">
          <p className="empty-state">{t("No free episodes are live yet. Check back after the next release.")}</p>
        </div>
      )}

      {!loading && !error && rows.length > 0 && (
        <section className="section preview-footer-cta">
          <div className="shell">
            <div className="download-card">
              <div className="download-copy">
                <span className="eyebrow">{t("Want more?")}</span>
                <h2>{t("Unlock every episode in the app")}</h2>
                <p>{t("Coins or a membership unlock paid episodes, downloads and the full library — while free previews stay available here on the web.")}</p>
                <div className="store-buttons">
                  <a className="btn btn-primary" href="#download">{t("Get the app")}</a>
                  <a className="btn btn-ghost" href="#premium">{t("See plans")}</a>
                </div>
              </div>
            </div>
          </div>
        </section>
      )}
    </main>
  );
}
