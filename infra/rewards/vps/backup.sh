#!/usr/bin/env bash
set -euo pipefail
umask 077
cd -- "$(dirname -- "${BASH_SOURCE[0]}")"
root=${REWARDS_BACKUP_DIR:-/var/backups/kilomystery-rewards}
recipient=${REWARDS_AGE_RECIPIENTS:-/etc/kilomystery-rewards/backup-recipients.txt}
days=${REWARDS_BACKUP_RETENTION_DAYS:-14}
[[ $days =~ ^[1-9][0-9]?$ && -s $recipient ]] || { echo "Configurare retention e destinatario age." >&2; exit 2; }
install -d -m 0700 "$root"
exec 9>"$root/.backup.lock"
flock -n 9
bash compose.sh run --rm -T tools check
temp=$(mktemp -d "$root/.partial.XXXXXX")
trap 'rm -rf -- "$temp"' EXIT
bash compose.sh exec -T db pg_dump -U postgres -d rewards_vps --format=custom --no-owner --no-privileges |
  age -R "$recipient" -o "$temp/database.dump.age"
test -s "$temp/database.dump.age"
(cd -- "$temp" && sha256sum database.dump.age > SHA256SUMS)
name=$(date -u +%Y%m%dT%H%M%SZ)
test ! -e "$root/$name"
mv -T -- "$temp" "$root/$name"
# Prune only finalized backup directories after successfully replacing the backup.
find "$root" -regextype posix-extended -mindepth 1 -maxdepth 1 -type d \
  -regex '.*/[0-9]{8}T[0-9]{6}Z' -mtime "+$days" -exec rm -rf -- {} +
echo "Backup cifrato completato in UTC: $name"
