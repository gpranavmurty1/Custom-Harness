#!/usr/bin/env bash
# Sets up the computer, and brings its shared settings up to date. Safe to run again.
#
#   setup.sh new      a new computer: installs the programs first. Run by a holder, by hand
#   setup.sh update   the settings only. Run by the installer together with a live release
#
# Staging and live share one computer, so everything here reaches customers at once.
# This script never opens a port. Which ports are open is decided in account 1 only (hosting/account-1.json).
# It holds no secrets and no addresses. It says which files a holder has to put in place.
set -euo pipefail
umask 022

HERE="$(cd "$(dirname "${BASH_SOURCE[0]}")" && pwd)"
PACKAGE="$(cd "$HERE/../.." && pwd)"
SETTINGS=/etc/food
MODE="${1:-}"

say() { printf '%s\n' "$*"; }
stop() {
  printf 'Stopped: %s\n' "$*" >&2
  exit 1
}

[[ "$MODE" == new || "$MODE" == update ]] || stop "use it like this: setup.sh new, or setup.sh update"
[[ "$(id -u)" == 0 ]] || stop "this has to run as root"
# shellcheck disable=SC1091
. /etc/os-release
[[ "${ID:-}" == ubuntu ]] || stop "this computer does not run Ubuntu"

# --- Programs, from their makers' own sources ------------------------------------------------------

# Adds a source only when its key is exactly the one that a person has checked (docs/hosting.md).
add_source() {
  local name="$1" key_address="$2" fingerprint="$3" line="$4"
  local key="/usr/share/keyrings/food-$name.gpg" fresh
  fresh="$(mktemp)"
  curl --fail --silent --show-error --location --proto '=https' "$key_address" | gpg --batch --yes --dearmor -o "$fresh"
  if ! gpg --batch --show-keys --with-colons "$fresh" | grep -q "^fpr:.*:$fingerprint:"; then
    rm -f "$fresh"
    stop "the key of the source \"$name\" is not the expected one. Nothing was installed from it"
  fi
  install -m 0644 "$fresh" "$key"
  rm -f "$fresh"
  printf 'deb [signed-by=%s] %s\n' "$key" "$line" >"/etc/apt/sources.list.d/food-$name.list"
}

install_programs() {
  export DEBIAN_FRONTEND=noninteractive
  apt-get update
  apt-get install --yes curl gnupg ca-certificates unattended-upgrades postgresql-common
  add_source postgresql https://www.postgresql.org/media/keys/ACCC4CF8.asc \
    B97B0AFCAA1A47F044F244A07FCC7D46ACCC4CF8 \
    "https://apt.postgresql.org/pub/repos/apt ${VERSION_CODENAME}-pgdg main"
  add_source caddy https://dl.cloudsmith.io/public/caddy/stable/gpg.key \
    65760C51EDEA2017CEA2CA15155B6D79CA56EA34 \
    "https://dl.cloudsmith.io/public/caddy/stable/deb/debian any-version main"
  # GitHub's own program checks the proofs of our versions.
  add_source github https://cli.github.com/packages/githubcli-archive-keyring.gpg \
    7F38BBB59D064DBCB3D84D725612B36462313325 \
    "https://cli.github.com/packages stable main"
  # The usual first database is not wanted: ours are made below, with their own settings.
  install -d /etc/postgresql-common/createcluster.d
  install -m 0644 "$HERE/database/no-first-database.conf" /etc/postgresql-common/createcluster.d/food.conf
  apt-get update
  apt-get install --yes postgresql-18 caddy gh
}

# --- Accounts and folders --------------------------------------------------------------------------

add_account() {
  id "$1" >/dev/null 2>&1 || useradd --system --user-group --no-create-home --shell /usr/sbin/nologin "$1"
}

# A part of the disk with a fixed size, so that whatever is inside cannot fill the disk under the live database.
add_part() {
  local name="$1" size="$2" place="$3"
  local file="/var/lib/food/parts/$name.img"
  if [[ ! -e "$file" ]]; then
    fallocate -l "$size" "$file.new"
    mkfs.ext4 -q -F -m 0 "$file.new"
    chmod 0600 "$file.new"
    mv "$file.new" "$file"
  fi
  install -d "$place"
  grep -q " $place " /etc/fstab || printf '%s %s ext4 loop,nofail,nosuid,nodev 0 2\n' "$file" "$place" >>/etc/fstab
  mountpoint -q "$place" || mount "$place"
}

make_folders() {
  add_account food-live
  add_account food-staging
  add_account food-sender
  # The sender reads sign-in records and visits, and takes files that the database hands over.
  usermod --append --groups food-live,systemd-journal,postgres food-sender
  # The database locks each change file itself, and reads the public key for that. It cannot read the secrets.
  usermod --append --groups food-sender postgres

  install -d -m 0755 /opt/food /opt/food/live /opt/food/live/versions /var/lib/food /var/log/food
  install -d -m 0700 /var/lib/food/parts
  # Only the installer writes here. The sender reads the installer's memory, to send a copy away.
  install -d -m 0755 /var/lib/food/installer
  install -d -m 0755 -o food-live -g food-live /var/lib/food/live
  install -d -m 0750 -o food-live -g food-live /var/log/food/live
  install -d -m 0755 -o food-sender -g food-sender /var/lib/food/sender
  install -d -m 0750 -o food-sender -g food-sender /var/log/food/visits
  install -d -m 0755 "$SETTINGS" "$SETTINGS/developers"
  install -d -m 0750 -g food-live "$SETTINGS/live"
  install -d -m 0750 -g food-staging "$SETTINGS/staging"
  install -d -m 0750 -g food-sender "$SETTINGS/backups"
  install -d -m 0700 "$SETTINGS/installer"

  # 5 GB of changes may wait. The rest is room for the full copy that is being made.
  add_part waiting 6G /var/spool/food
  install -d -m 2770 -o postgres -g postgres /var/spool/food/changes
  install -d -m 0750 -o food-sender -g food-sender /var/spool/food/others
  add_part staging 5G /srv/food-staging
  # The installer writes the versions with full rights. So staging itself may not change anything there.
  install -d -m 0755 -o root -g root /srv/food-staging /srv/food-staging/versions
  for folder in state records database-settings; do
    install -d -m 0755 -o food-staging -g food-staging "/srv/food-staging/$folder"
  done
}

emergency_memory() {
  if [[ ! -e /var/lib/food/emergency-memory ]]; then
    fallocate -l 512M /var/lib/food/emergency-memory.new
    chmod 0600 /var/lib/food/emergency-memory.new
    mkswap -q /var/lib/food/emergency-memory.new
    mv /var/lib/food/emergency-memory.new /var/lib/food/emergency-memory
  fi
  grep -q '^/var/lib/food/emergency-memory ' /etc/fstab ||
    printf '/var/lib/food/emergency-memory none swap sw 0 0\n' >>/etc/fstab
  swapon --show=NAME --noheadings | grep -qx /var/lib/food/emergency-memory || swapon /var/lib/food/emergency-memory
}

# --- Settings --------------------------------------------------------------------------------------

need_file() {
  [[ -s "$1" ]] || stop "a holder has to put this file in place first: $1 ($2). See docs/hosting.md"
}

check_holders_files() {
  need_file "$SETTINGS/web-server.env" "the web addresses, and the restaurant's name and number"
  need_file "$SETTINGS/live/settings.json" "the live app's settings"
  need_file "$SETTINGS/live/secrets.json" "the live app's secrets"
  need_file "$SETTINGS/staging/settings.json" "staging's settings"
  need_file "$SETTINGS/staging/secrets.json" "staging's secrets"
  need_file "$SETTINGS/backups/settings.json" "where backups go"
  need_file "$SETTINGS/backups/secrets.json" "the key that adds backups"
  need_file "$SETTINGS/installer/settings.json" "which repository versions come from"
  # Each secret is readable by its own program only.
  chown food-live:food-live "$SETTINGS/live/secrets.json"
  chown food-staging:food-staging "$SETTINGS/staging/secrets.json"
  chown food-sender:food-sender "$SETTINGS/backups/secrets.json"
  chmod 0600 "$SETTINGS"/{live,staging,backups}/secrets.json "$SETTINGS/web-server.env"
}

databases() {
  # Change files of 1 MB can only be chosen when the database is made.
  if [[ ! -d /etc/postgresql/18/live ]]; then
    pg_createcluster 18 live --port 5432 --start-conf auto -- --wal-segsize=1 --data-checksums --auth-host=scram-sha-256
  fi
  if [[ ! -d /etc/postgresql/18/staging ]]; then
    pg_createcluster 18 staging --port 5433 --user food-staging --group food-staging --start-conf manual \
      --datadir /srv/food-staging/database -- --data-checksums --auth-host=scram-sha-256
  fi
  install -m 0644 "$HERE/database/live.conf" /etc/postgresql/18/live/conf.d/food.conf
  install -m 0644 "$HERE/database/staging.conf" /etc/postgresql/18/staging/conf.d/food.conf
}

services() {
  local file name
  for file in "$HERE"/services/*; do
    name="$(basename "$file")"
    if [[ -d "$file" ]]; then
      install -d "/etc/systemd/system/$name"
      install -m 0644 "$file"/*.conf "/etc/systemd/system/$name/"
    else
      install -m 0644 "$file" "/etc/systemd/system/$name"
    fi
  done
  systemctl daemon-reload
  install -m 0755 "$HERE/commands/food-installer" /usr/local/sbin/food-installer
  install -m 0755 "$HERE/commands/food-app" /usr/local/sbin/food-app
}

web_server() {
  install -d /etc/caddy /usr/share/food
  install -m 0644 "$HERE/web-server/please-call.html" /usr/share/food/please-call.html
  # A mistake in the new settings must not take away the ones that work. The check also opens the web
  # server's record file, so it runs as the web server: a file made by root would keep it out for good.
  (
    set -a
    # shellcheck disable=SC1091
    . "$SETTINGS/web-server.env"
    set +a
    runuser -u caddy -- env HOME=/var/lib/caddy caddy validate --config "$HERE/web-server/Caddyfile" --adapter caddyfile
  ) || stop "the new web server settings contain a mistake. The old ones stay"
  install -m 0644 "$HERE/web-server/Caddyfile" /etc/caddy/Caddyfile
}

updates_and_times() {
  timedatectl set-timezone Asia/Kolkata
  install -m 0644 "$HERE/updates/52food-updates" /etc/apt/apt.conf.d/52food-updates
  install -d /etc/systemd/journald.conf.d
  install -m 0644 "$HERE/updates/journal.conf" /etc/systemd/journald.conf.d/food.conf
}

# Each developer has an account and a key of their own. Passwords and shared accounts are refused.
developers() {
  local key name count=0
  getent group food-developers >/dev/null || groupadd food-developers
  for key in "$SETTINGS"/developers/*.pub; do
    [[ -s "$key" ]] || continue
    name="$(basename "$key" .pub)"
    [[ "$name" =~ ^[a-z][a-z0-9-]{1,30}$ ]] || stop "not a name for an account: $name"
    id "$name" >/dev/null 2>&1 || useradd --create-home --shell /bin/bash "$name"
    usermod --append --groups food-developers,adm "$name"
    install -d -m 0700 -o "$name" -g "$name" "/home/$name/.ssh"
    install -m 0600 -o "$name" -g "$name" "$key" "/home/$name/.ssh/authorized_keys"
    count=$((count + 1))
  done
  # Without this check, a missing file would lock everyone out.
  [[ "$count" -gt 0 ]] || stop "no developer's key was found in $SETTINGS/developers. Nobody could sign in any more"
  for name in $(getent group food-developers | cut -d: -f4 | tr ',' ' '); do
    [[ -s "$SETTINGS/developers/$name.pub" ]] || gpasswd --delete "$name" food-developers
  done
  # Both are checked before they are put in place, so that a mistake never takes away the ones that work.
  visudo --check --quiet --file="$HERE/sign-in/sudoers" ||
    stop "the rights of developers contain a mistake. The old ones stay"
  install -m 0440 "$HERE/sign-in/sudoers" /etc/sudoers.d/food-developers
  # The check needs this folder, which exists only after somebody signed in since the last start.
  install -d -m 0755 /run/sshd
  sshd -t -f "$HERE/sign-in/ssh.conf" ||
    stop "the settings for signing in contain a mistake. The old ones stay"
  install -m 0644 "$HERE/sign-in/ssh.conf" /etc/ssh/sshd_config.d/00-food.conf
  systemctl reload-or-restart ssh
}

first_database_accounts() {
  systemctl start postgresql@18-live
  # The sender may copy the whole database, but not change it.
  runuser -u postgres -- psql --port 5432 --quiet --set ON_ERROR_STOP=1 --file "$HERE/database/sender-account.sql"
}

# Some settings of the database count only after a restart. A release restarts the app right after this.
apply_database_settings() {
  local waiting
  systemctl reload postgresql@18-live
  # The database reads its settings a moment after it was asked to.
  sleep 2
  waiting="$(runuser -u postgres -- psql --port 5432 --no-align --tuples-only \
    --command 'SELECT count(*) FROM pg_settings WHERE pending_restart')"
  if [[ "$waiting" != 0 ]]; then
    say "Restarting the database, because $waiting of its settings need it"
    systemctl restart postgresql@18-live
  fi
}

# A web server that still runs with other settings, as right after it was installed, cannot be asked to
# read new ones: it does not listen at the place that ours name.
apply_web_server_settings() {
  if [[ -S /run/caddy/admin.sock ]] && systemctl is-active --quiet caddy; then
    systemctl reload caddy
  else
    systemctl restart caddy
  fi
}

start_everything() {
  systemctl enable --quiet postgresql@18-live caddy food-live-app
  systemctl restart systemd-journald
  apply_database_settings
  apply_web_server_settings
  # These are never started here, only restarted where they run already. On a new computer, the sender would
  # add a full copy of the still empty database, and a restore would then take that one as the newest.
  # A holder starts them, when the right database is in place (docs/hosting.md and docs/restore.md).
  systemctl try-restart food-sender food-installer.timer food-staging-hours.timer
}

if [[ "$MODE" == new ]]; then
  say "Installing the programs"
  install_programs
fi
say "Folders and parts of the disk"
make_folders
check_holders_files
emergency_memory
say "Settings"
databases
services
web_server
updates_and_times
developers
first_database_accounts
start_everything
say "Done: $PACKAGE"
if [[ "$MODE" == new ]]; then
  say "Backups and releases are still OFF. A holder starts them after the database is in place"
  say "Next: docs/hosting.md, \"The Databases\", or after a fault docs/restore.md, step 2"
fi
