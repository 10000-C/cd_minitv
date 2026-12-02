# Public UI languages

The public website and H5 default to Traditional Chinese (`zh-Hant`) when there is no saved valid preference. They also retain Simplified Chinese (`zh`) and English (`en`). Existing explicit preferences are preserved; upgrading the frontend does not overwrite a user's choice.

Language choices are inside Settings, not a homepage language form:

- H5: Me / 我 → Settings / 設定 → Language / 語言.
- Website: the Settings / 設定 button opens language choices. The standalone privacy page uses the same settings and preference.

The website stores its preference in `drama_web_locale`. H5 preserves the existing `minitv_h5_locale` key. Storage is origin-specific, so separate website and H5 domains do not automatically share a preference.

`shared/locale.ts` owns the supported choices, Traditional default, date-format locale mapping and backend locale mapping. H5 sends Traditional requests as the existing backend `zh` locale; it never requires a new backend locale value. Chinese count units use 萬 for Traditional and 万 for Simplified.

H5 UI messages are in `h5/src/copy.ts` and `h5/src/copy-traditional.ts`. Website messages are in `web/src/translations.ts`. Translation tables are static files; no runtime conversion library or translation service is required. The Traditional copy uses interface terms such as 登入, 設定, 畫質 and 留言. Preserve interpolation variables when editing copy.

The standalone privacy page contains the three static policy-language variants and a small settings entry. It remains a draft; translating the existing policy is not legal approval or confirmation that every provider/policy statement matches the final deployment.

Drama titles, synopses, user comments, supplied promotional imagery and video subtitles are not automatically translated. Dynamic operational content should be authored in the intended language. Local demo titles and covers may remain in their original language.

The operations console and native Flutter app are outside this public-web localization change. Authentication, payment, publication and playback permissions remain unchanged.

## Verification

After installing website dependencies:

```sh
node --test shared/localization.test.mjs shared/branding.test.mjs
npm --prefix web run build
npm --prefix h5 run build
```

Browser checks cover new-visitor Traditional defaults, no header language form, all three Settings choices, persistence across reload, localized preview counts and locked messages, standalone privacy switching, and actual local HLS playback.
