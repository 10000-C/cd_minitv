#!/usr/bin/env bash
# Invoke under scripts/release.py run; requires freshly built static sites.
set -euo pipefail
root=$(git rev-parse --show-toplevel); cd "$root"
sha=$(git rev-parse HEAD)
[[ $(cat .audit/tv-product-dist/revision) = "$sha" ]] || { printf 'Build revision mismatch\n' >&2; exit 1; }
git diff --quiet HEAD -- backend web admin h5 shared scripts || { printf 'Deployment inputs have uncommitted changes\n' >&2; exit 1; }
work=$(mktemp -d); trap 'rm -rf "$work"' EXIT
mkdir "$work/payload"
git archive HEAD backend scripts/tv-product-install.sh scripts/blushdeer-locations.conf | tar xf - -C "$work/payload"
cp -r .audit/tv-product-dist/site "$work/payload/site"
chmod -R a+rX "$work/payload"
tar czf "$work/bundle.tar.gz" -C "$work/payload" .
remote=$(ssh -o BatchMode=yes tv-product 'umask 077; mktemp -d /tmp/blushdeer-release.XXXXXXXX')
[[ $remote =~ ^/tmp/blushdeer-release\.[[:alnum:]]+$ ]] || exit 1
ssh -o BatchMode=yes tv-product "cat >'$remote/bundle.tar.gz'" < "$work/bundle.tar.gz"
ssh -o BatchMode=yes tv-product "set -eu; cd '$remote'; tar xzf bundle.tar.gz ./scripts/tv-product-install.sh; bash scripts/tv-product-install.sh '$sha'; cd /; rm -rf '$remote'"
