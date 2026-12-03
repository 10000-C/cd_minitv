#!/usr/bin/env bash
# Remote payload invoked by deploy_tv_product.sh under the repository release lock.
set -euo pipefail
sha=${1:?missing revision}
[[ $sha =~ ^[0-9a-f]{40}$ && $(id -u) = 0 ]] || exit 2
base=/opt/blushdeer
conf=/etc/blushdeer
release=$base/releases/$sha
export DEBIAN_FRONTEND=noninteractive
if ! command -v nginx >/dev/null || ! command -v psql >/dev/null || ! command -v redis-server >/dev/null || ! dpkg -s python3-venv >/dev/null 2>&1; then
  apt-get -q update
  apt-get -qy install nginx postgresql redis-server python3-venv ca-certificates curl
fi
id blushdeer >/dev/null 2>&1 || useradd --system --user-group --home-dir "$base" --shell /usr/sbin/nologin blushdeer
install -d -m 755 "$base/releases" "$release"
install -d -m 700 "$conf" "$conf/tls"
tar xzf "$PWD/bundle.tar.gz" -C "$release"
if [[ ! -f $conf/api.env ]]; then
  umask 077
  python3 - "$conf" <<'PY'
from pathlib import Path
import secrets,sys
p=Path(sys.argv[1]); pg,redis,admin=(secrets.token_hex(32) for _ in range(3))
(p/'api.env').write_text(f'APP_ENV=production\nDATABASE_URL=postgresql://blushdeer:{pg}@127.0.0.1:5432/blushdeer\nREDIS_URL=redis://:{redis}@127.0.0.1:16380/0\nCORS_ORIGINS=https://blushdeer.top,https://www.blushdeer.top\nH5_PUBLIC_BASE_URL=https://blushdeer.top/h5\nBUNNY_MODE=real\nBUNNY_CALLBACK_SECRET={secrets.token_hex(32)}\nMODERATION_KEY_SECRET={secrets.token_hex(32)}\n')
(p/'initial-admin-password').write_text(admin+'\n')
(p/'redis.acl').write_text('user default on >'+redis+' ~* &* +@all\n')
PY
  umask 022
fi
if ! command -v ffprobe >/dev/null || ! command -v ffmpeg >/dev/null; then
  apt-get -q update; apt-get -qy install --no-install-recommends ffmpeg
fi
systemctl enable --now postgresql
set -a; source "$conf/api.env"; set +a
if ! runuser -u postgres -- psql -tAc "SELECT 1 FROM pg_roles WHERE rolname='blushdeer'" | grep -qx 1; then
  pw=$(python3 -c 'import os,urllib.parse; print(urllib.parse.urlsplit(os.environ["DATABASE_URL"]).password)')
  [[ $pw =~ ^[a-f0-9]{64}$ ]] || exit 2
  printf "CREATE ROLE blushdeer LOGIN PASSWORD '%s';\n" "$pw" | runuser -u postgres -- psql -v ON_ERROR_STOP=1 >/dev/null
fi
if ! runuser -u postgres -- psql -tAc "SELECT 1 FROM pg_database WHERE datname='blushdeer'" | grep -qx 1; then runuser -u postgres -- createdb -O blushdeer blushdeer; fi
install -d -o redis -g redis -m 750 /var/lib/blushdeer-redis
install -o root -g redis -m 640 "$conf/redis.acl" /var/lib/blushdeer-redis/users.acl
cat > /etc/systemd/system/blushdeer-redis.service <<'UNIT'
[Unit]
Description=blushdeer private Redis
After=network.target
[Service]
User=redis
Group=redis
ExecStart=/usr/bin/redis-server --bind 127.0.0.1 --port 16380 --aclfile /var/lib/blushdeer-redis/users.acl --dir /var/lib/blushdeer-redis --appendonly yes
Restart=on-failure
NoNewPrivileges=yes
[Install]
WantedBy=multi-user.target
UNIT
systemctl daemon-reload
systemctl enable --now blushdeer-redis
python3 -m venv "$base/venv"
"$base/venv/bin/pip" --disable-pip-version-check -q install -r "$release/backend/requirements.txt"
# Exercise the new release before migrating the live database. Only the freshly
# created smoke database belongs to this run; never use the destructive pytest fixture.
(
  set -e
  smoke="blushdeer_import_smoke_$(python3 -c 'import secrets; print(secrets.token_hex(8))')"
  runuser -u postgres -- createdb -O blushdeer "$smoke"
  trap 'runuser -u postgres -- dropdb "$smoke"' EXIT
  export DATABASE_URL="${DATABASE_URL%/*}/$smoke" ALEMBIC_DATABASE_URL="${DATABASE_URL%/*}/$smoke" BUNNY_MODE=real
  cd "$release/backend"; "$base/venv/bin/alembic" upgrade head
  "$base/venv/bin/python" tests/remote_import_smoke.py
)
(cd "$release/backend"; "$base/venv/bin/alembic" upgrade head; if [[ -f $conf/initial-admin-password ]]; then export SEED_ADMIN_PASSWORD="$(<"$conf/initial-admin-password")"; fi; "$base/venv/bin/python" -m app.seed_admin)
ln -sfn "$release" "$base/current.new"; mv -Tf "$base/current.new" "$base/current"
cat >/etc/systemd/system/blushdeer-api.service <<'UNIT'
[Unit]
Description=blushdeer API
After=postgresql.service blushdeer-redis.service
[Service]
User=blushdeer
Group=blushdeer
WorkingDirectory=/opt/blushdeer/current/backend
EnvironmentFile=/etc/blushdeer/api.env
ExecStart=/opt/blushdeer/venv/bin/uvicorn app.main:app --host 127.0.0.1 --port 18110
Restart=on-failure
RestartSec=2
NoNewPrivileges=yes
PrivateTmp=yes
ProtectSystem=strict
ProtectHome=yes
[Install]
WantedBy=multi-user.target
UNIT
cat >/etc/systemd/system/blushdeer-import.service <<'UNIT'
[Unit]
Description=blushdeer media import worker
After=postgresql.service network-online.target
[Service]
User=blushdeer
Group=blushdeer
WorkingDirectory=/opt/blushdeer/current/backend
EnvironmentFile=/etc/blushdeer/api.env
ExecStart=/opt/blushdeer/venv/bin/python -m app.modules.content.import_worker
Restart=always
RestartSec=5
StateDirectory=blushdeer-import
StateDirectoryMode=0700
UMask=0077
PrivateTmp=yes
NoNewPrivileges=yes
ProtectSystem=strict
ProtectHome=yes
MemoryMax=1G
TasksMax=64
LimitFSIZE=512M
[Install]
WantedBy=multi-user.target
UNIT
systemctl daemon-reload; systemctl enable blushdeer-api; systemctl restart blushdeer-api
systemctl enable blushdeer-import; systemctl restart blushdeer-import
curl --retry 15 --retry-connrefused --retry-delay 1 -fsS http://127.0.0.1:18110/health
site=/etc/nginx/sites-available/blushdeer
install -m 644 "$release/scripts/blushdeer-locations.conf" "$conf/locations.conf"
cat > "$site" <<'NGINX'
limit_req_zone $binary_remote_addr zone=blushdeer_login:1m rate=5r/m;
server { listen 80; server_name blushdeer.top www.blushdeer.top; return 308 https://blushdeer.top$request_uri; }
server { listen 127.0.0.1:18081; server_name blushdeer.top; include /etc/blushdeer/locations.conf; }
NGINX
if [[ -s $conf/tls/fullchain.pem && -s $conf/tls/privkey.pem ]]; then
  for host in blushdeer.top www.blushdeer.top; do openssl x509 -in "$conf/tls/fullchain.pem" -noout -checkhost "$host" | grep -q 'does match'; done
  openssl x509 -checkend 0 -noout -in "$conf/tls/fullchain.pem"
  cat >> "$site" <<'NGINX'
server { listen 443 ssl; server_name www.blushdeer.top; ssl_certificate /etc/blushdeer/tls/fullchain.pem; ssl_certificate_key /etc/blushdeer/tls/privkey.pem; return 308 https://blushdeer.top$request_uri; }
server { listen 443 ssl; server_name blushdeer.top; ssl_certificate /etc/blushdeer/tls/fullchain.pem; ssl_certificate_key /etc/blushdeer/tls/privkey.pem; include /etc/blushdeer/locations.conf; }
NGINX
fi
ln -sfn "$site" /etc/nginx/sites-enabled/blushdeer
nginx -t; systemctl enable --now nginx; systemctl reload nginx
for route in / /h5/ /admin/login /v1/home/groups /health; do curl -fsS -o /dev/null "http://127.0.0.1:18081$route"; done
printf '\nInstalled %s; local routes checked.\n' "$sha"
