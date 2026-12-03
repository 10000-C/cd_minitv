#!/usr/bin/env bash
# Run on tv-product via release.py, outside the web and worker processes.
set -euo pipefail
version=v2.9.8
digest=e890975bc2549807bbcc0b584ffafda72cc7c93349dd99c80483dd784f6c4609
[[ $(uname -m) = x86_64 ]]
root=/opt/blushdeer/toolbin
install -d -m 755 "$root"
work=$(mktemp -d); trap 'rm -rf "$work"' EXIT
curl -fLsS --retry 2 --max-time 180 "https://github.com/denoland/deno/releases/download/$version/deno-x86_64-unknown-linux-gnu.zip" -o "$work/runtime.zip"
printf '%s  %s\n' "$digest" "$work/runtime.zip" | sha256sum -c -
python3 - "$work" <<'PY'
import shutil,sys,zipfile
from pathlib import Path
p=Path(sys.argv[1]);
with zipfile.ZipFile(p/'runtime.zip') as z, z.open('deno') as src, (p/'deno').open('wb') as dst: shutil.copyfileobj(src,dst)
PY
install -m 755 "$work/deno" "$root/deno.new"; mv -f "$root/deno.new" "$root/deno"
install -d /etc/systemd/system/blushdeer-import.service.d
printf '%s\n' '[Service]' 'Environment=PATH=/opt/blushdeer/toolbin:/usr/local/bin:/usr/bin:/bin' 'Environment=DENO_DIR=/var/lib/blushdeer-import/.deno' >/etc/systemd/system/blushdeer-import.service.d/runtime.conf
systemctl daemon-reload; systemctl restart blushdeer-import; systemctl is-active blushdeer-import
runuser -u blushdeer -- "$root/deno" --version
