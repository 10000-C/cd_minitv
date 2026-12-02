#!/usr/bin/env bash
# Run locally with locked dependencies installed in each frontend.
set -euo pipefail
cd "$(git rev-parse --show-toplevel)"
root=$PWD
out=$root/.audit/tv-product-dist
mkdir -p "$out"
rm -f "$out/revision"
git diff --quiet HEAD -- web admin h5 shared scripts backend || { printf 'Commit deployment inputs first\n' >&2; exit 1; }
export VITE_BRAND_NAME=blushdeer VITE_BRAND_COLOR='#B76E79' VITE_BRAND_LOGO_URL=./brand/icon.png
export VITE_BRAND_WORDMARK_URL=./brand/wordmark.png VITE_BRAND_FAVICON_URL=./brand/favicon-32.png VITE_BRAND_TOUCH_ICON_URL=./brand/apple-touch-icon.png
export VITE_API_BASE=https://blushdeer.top VITE_H5_URL=https://blushdeer.top/h5/ VITE_ADMIN_URL=https://blushdeer.top/admin/ VITE_ADMIN_ROUTER_BASE=/admin
# Do not inherit optional links from the developer's root .env.
export VITE_ANDROID_APK_URL="${BLUSHDEER_APK_URL:-}" VITE_IOS_APP_URL="${BLUSHDEER_IOS_URL:-}" VITE_GOOGLE_PLAY_URL="${BLUSHDEER_PLAY_URL:-}"
export VITE_BRAND_HERO_IMAGE_URL="${BLUSHDEER_HERO_URL:-}" VITE_BRAND_QR_IMAGE_URL="${BLUSHDEER_QR_URL:-}" VITE_OPERATOR_NAME="${BLUSHDEER_OPERATOR:-}" VITE_CONTACT_EMAIL="${BLUSHDEER_CONTACT:-}"
for app in web h5 admin; do
  target=$out/site; prefix=/
  if [[ $app != web ]]; then target+=/$app; prefix=/$app/; fi
  if command -v cygpath >/dev/null; then target=$(cygpath -m "$target"); fi
  MSYS_NO_PATHCONV=1 MSYS2_ARG_CONV_EXCL='*' MSYS2_ENV_CONV_EXCL=VITE_ADMIN_ROUTER_BASE npm --prefix "$app" run build -- "--base=$prefix" --outDir "$target" --emptyOutDir
done
node --input-type=module - "$out/site" <<'JS'
import { readFileSync, existsSync } from 'node:fs';
import { join } from 'node:path';
const root = '.audit/tv-product-dist/site';
for (const file of ['index.html','privacy.html','h5/index.html','admin/index.html']) {
  const html = readFileSync(join(root,file),'utf8');
  const assets = [...html.matchAll(/(?:src|href)="(\/[^"?#]+\.(?:js|css|svg|png))"/g)].map(match => match[1]);
  if (!assets.some(url => url.endsWith('.js'))) throw Error(`Missing JS in ${file}`);
  for (const url of assets) if (!existsSync(join(root,url))) throw Error(`Missing ${url} referenced by ${file}`);
}
JS
git rev-parse HEAD > "$out/revision"
