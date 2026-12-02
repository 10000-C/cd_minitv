# Environment-controlled web branding

The website, H5 and operations console use the same public environment-variable contract. Build from the repository checkout with its `shared/` directory available, rather than copying a single app directory in isolation. React UI and generated HTML, including the standalone privacy page, read the same shared configuration. No backend or database changes are required.

## Configure the three apps

Copy the public settings block from `.env.frontend.example` into the repository root `.env`, preserving its existing backend settings. The three apps read these allowlisted brand keys from the root through Vite's dotenv loader. They never inject the complete root environment. A per-app `.env.local` or `.env.production.local` can override an individual brand setting. Exported shell variables take precedence through Vite's normal environment loading.

Restart dev servers after changing the root environment. For production, keep the root `.env` available to the build, or supply the same public variables on the build platform. Rebuild and redeploy static files after changing values. Setting Nginx environment variables after a build does not modify existing JavaScript or HTML.

Existing `VITE_API_BASE` configuration is independent and remains unchanged. Empty H5/admin destination settings preserve current service URLs. If using new domains, configure CORS and OAuth separately before switching public traffic.

All `VITE_*` values are public and appear in downloaded files. Never use this configuration for Resend, Stripe, Bunny, database or administrator secrets. `VITE_CONTACT_EMAIL` is a displayed support address; it does not configure verification-code delivery. Email delivery still uses backend `RESEND_API_KEY` and `RESEND_FROM`.

## Settings

| Variable | Effect | Empty/default behavior |
| --- | --- | --- |
| `VITE_BRAND_NAME` | Website/H5 names, console identity and page titles | `Short dramas`, a temporary descriptive label |
| `VITE_BRAND_LOGO_URL` | Website/H5/console logos and website poster fallback | The configured favicon or neutral icon |
| `VITE_BRAND_WORDMARK_URL` | Optional horizontal wordmark beside the symbol | Plain brand name |
| `VITE_BRAND_FAVICON_URL` | Browser icons for all three apps and privacy page | Per-app neutral SVG |
| `VITE_BRAND_TOUCH_ICON_URL` | iOS home-screen icon | Configured favicon |
| `VITE_BRAND_HERO_IMAGE_URL` | Website phone preview image | Neutral preview SVG |
| `VITE_BRAND_QR_IMAGE_URL` | Website QR image | Explicit pending placeholder, never the former QR code |
| `VITE_BRAND_COLOR` | Primary CSS variables and Ant Design primary token | `#B76E79`; must be a six-digit hex color |
| `VITE_OPERATOR_NAME` | Operator identity in static privacy page | Explicit operator-pending label |
| `VITE_CONTACT_EMAIL` | Website Contact link, privacy contacts, H5 settings and console login support | No support link; privacy shows contact-pending label |
| `VITE_H5_URL` | Website links to the H5 app | Existing H5 service URL |
| `VITE_ADMIN_URL` | Website footer console link | Existing console URL |
| `VITE_ANDROID_APK_URL` | Enables Android download button | Button disabled |
| `VITE_IOS_APP_URL` | Opens App Store destination | Coming-soon notice |
| `VITE_GOOGLE_PLAY_URL` | Opens Google Play destination | Coming-soon notice |

Asset URLs can use HTTP(S), root paths such as `/brand/logo.svg`, or base-relative paths such as `./brand/logo.png`. Base-relative asset paths automatically resolve to `/admin/brand/...` in the console production build and `/brand/...` on the other sites. Destination links require HTTP(S) or a root path. Script/data URLs, protocol-relative URLs and embedded username/password credentials are rejected. Prefer HTTPS in production.

The QR image must encode the actual intended destination. Setting its image URL does not generate or verify a QR code. Custom logos are displayed with contain sizing; provide a symbol-sized logo for compact headers.

The color setting drives primary icons, selected states, button gradients, shadows, drag/drop accents and the single-series playback chart accent. Success, warning, error, categorical series colors and gold reward indicators retain their meaning. The requested blushdeer base color is `#B76E79`. Solid white-text buttons use a derived darker rose for readability; pure white against the base has only 3.8:1 contrast, while the derived `#925861` has 5.54:1. The privacy policy remains a draft until its contents, operator, contact details and dates have been reviewed for the actual product.

## Current blushdeer artwork

The supplied masters are `assets/brand/blushdeer logo.png` and `assets/brand/text.png`. Their checkerboard is opaque image content, not alpha. They are preserved unchanged. `scripts/prepare_brand_assets.py` extracts the rose-colored artwork from its neutral background, removes excess margins, and exports a transparent symbol, wordmark and browser icons into each app's `public/brand/` directory. Background extraction is tailored to these rose-colored masters; future logos should preferably supply real transparency. The full transparent deer is retained as `logo.png`. Compact headers use `icon.png`, a source-derived deer-head crop with thicker white strokes on a contrasting rose tile. Favicons at 16 and 32 pixels and the home-screen icon use the same compact treatment so the full-body outline is not lost at small sizes.

To regenerate with Pillow installed:

```sh
python scripts/prepare_brand_assets.py --logo "assets/brand/blushdeer logo.png" --wordmark assets/brand/text.png --color "#B76E79"
```

## Artwork to provide

- Prefer an SVG symbol with outlined lettering and no embedded bitmap or external font dependency.
- Alternatively provide a 1024 × 1024 transparent PNG symbol. A 512 × 512 source is usable, but 1024 × 1024 is preferred.
- If available, also provide a horizontal symbol-and-name lockup. Use a PNG width of at least 1200 pixels and preserve its aspect ratio.
- Provide a light version for dark backgrounds if needed, and the exact product name and capitalization.

Browser favicons can be exported from the approved symbol. Native app icons are outside this web-only rollout.

## Verify

After installing the website's locked dependencies, run the shared configuration tests:

```sh
node --test shared/branding.test.mjs
```

Build all three apps and inspect both the site and `/privacy.html`. Check default placeholders when optional settings are empty, and actual logos, contact links and titles when configured. The HTML transform escapes owner-provided names and addresses rather than inserting them as markup.

Backend code, API contracts, local storage keys, payment and membership behavior, upload and playback protocols are unchanged. Native Flutter assets and identities, historical screenshots, software license notices and drama artwork are not renamed by these variables.
