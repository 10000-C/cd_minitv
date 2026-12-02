#!/usr/bin/env bash
# Run on tv-product through release.py; does not restart the API or copy secrets.
set -euo pipefail
site=/etc/nginx/sites-available/blushdeer
cert=/etc/blushdeer/tls/fullchain.pem
key=/etc/blushdeer/tls/privkey.pem
test -s "$cert" && test -s "$key"
chmod 600 "$key"
for host in blushdeer.top www.blushdeer.top; do
  openssl x509 -in "$cert" -noout -checkhost "$host" | grep -q 'does match'
done
openssl x509 -in "$cert" -noout -checkend 0
a=$(openssl x509 -in "$cert" -noout -pubkey)
b=$(openssl pkey -in "$key" -passin pass: -pubout)
test "$a" = "$b"
pin="sha256//$(printf '%s\n' "$a" | openssl pkey -pubin -outform DER | openssl dgst -sha256 -binary | openssl base64 -A)"
work=$(mktemp -d); trap 'rm -rf "$work"' EXIT
cp -p "$site" "$work/original"
if ! grep -q 'listen 443 ssl;' "$site"; then
  cp -p "$site" "$work/site"
  cat >> "$work/site" <<'NGINX'
server { listen 443 ssl; server_name www.blushdeer.top; ssl_certificate /etc/blushdeer/tls/fullchain.pem; ssl_certificate_key /etc/blushdeer/tls/privkey.pem; return 308 https://blushdeer.top$request_uri; }
server { listen 443 ssl; server_name blushdeer.top; ssl_certificate /etc/blushdeer/tls/fullchain.pem; ssl_certificate_key /etc/blushdeer/tls/privkey.pem; include /etc/blushdeer/locations.conf; }
NGINX
  install -m 644 "$work/site" "$site"
fi
verify() {
  local route status
  for route in / /h5/ /admin/login /health; do
    status=$(curl --noproxy '*' -ksS --pinnedpubkey "$pin" --resolve blushdeer.top:443:127.0.0.1 -o /dev/null -w '%{http_code}' "https://blushdeer.top$route") || return 1
    [[ $status == 200 ]] || return 1
  done
  [[ $(curl --noproxy '*' -ksS --pinnedpubkey "$pin" --resolve www.blushdeer.top:443:127.0.0.1 -o /dev/null -w '%{http_code} %{redirect_url}' https://www.blushdeer.top/h5/) == '308 https://blushdeer.top/h5/' ]]
}
if ! nginx -t || ! systemctl reload nginx || ! verify; then
  install -m 644 "$work/original" "$site"
  nginx -t && systemctl reload nginx
  exit 1
fi
printf 'Origin TLS and www redirect verified; private key mode %s\n' "$(stat -c %a "$key")"
