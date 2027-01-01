#!/usr/bin/env bash
# Staging's own settings. They come with a package as soon as it reaches staging.
# The installer runs this with staging's own account, which cannot write anywhere outside /srv/food-staging.
set -euo pipefail
umask 022

HERE="$(cd "$(dirname "${BASH_SOURCE[0]}")" && pwd)"
[[ "$(id -un)" == food-staging ]] || {
  printf 'Stopped: this has to run with the account food-staging\n' >&2
  exit 1
}
install -m 0644 "$HERE/database.conf" /srv/food-staging/database-settings/database.conf.new
mv /srv/food-staging/database-settings/database.conf.new /srv/food-staging/database-settings/database.conf
