# Web brand assets awaiting replacement

The website, H5 and operations console currently use neutral placeholders. `Short dramas` is a descriptive temporary label, not a selected product name.

## Artwork to provide

- Prefer an SVG symbol with outlined lettering and no embedded bitmap or external font dependency. SVG does not need a fixed pixel size.
- Alternatively provide a 1024 × 1024 transparent PNG symbol, without a screenshot frame or a large empty border. A 512 × 512 source is usable, but 1024 × 1024 is preferred.
- If available, also provide a horizontal symbol-and-name lockup. For PNG, use a width of at least 1200 pixels and preserve its natural aspect ratio. Height is not fixed.
- Provide a light version for dark backgrounds if the normal artwork is dark.
- Provide the exact product name, including capitalization. No API host, storage key, package identity or business rule should be renamed merely to change displayed branding.

Browser favicons can be exported from the approved symbol. A separate native App Store icon is not needed for this web-only rollout.

## Current placeholders

| Consumer | Asset |
| --- | --- |
| Website header, footer, privacy page, poster fallback and pending QR tile | `web/public/brand/placeholder.svg` |
| Website phone preview | `web/public/preview-placeholder.svg` |
| H5 favicon | `h5/public/favicon.svg` |
| Operations console favicon | `admin/public/favicon.svg` |

The old QR codes and APK distribution module have been removed. The Android download button is disabled until an owner-approved artifact is provided. Create new QR codes only after the intended destination is confirmed. Do not restore a QR code for the former product.

The privacy page is explicitly a draft. The original personal email and operator name have been removed. Configure the actual operator, contact details and effective date before public launch.

## Scope retained

Business content, backend code, API addresses, local storage keys, payment and membership behavior, upload and playback protocols are unchanged. Existing public H5 and admin destination constants still point to the current services pending a separate domain decision.

Native Flutter icons, bundle identities, historical documentation and screenshots, copyright/license notices and content artwork are outside this web cleanup. Native rebranding requires a separate export and build verification after the final logo is approved.
