#!/usr/bin/env bash
set -euo pipefail
umask 077
cd -- "$(dirname -- "${BASH_SOURCE[0]}")"
if [[ $# != 2 || ! -f $1/database.dump.age || ! -f $1/SHA256SUMS || ! -f $2 ]]; then
  echo "Uso: restore-check.sh /directory/del/backup /percorso/chiave-age" >&2
  exit 2
fi
expected=$(<"$1/SHA256SUMS")
actual=$(cd -- "$1" && sha256sum database.dump.age)
[[ $actual == "$expected" ]] || { echo "Checksum backup non corrispondente." >&2; exit 1; }
scratch="rewards_restore_$(date +%s)_$$"
bash compose.sh exec -T db createdb -U postgres -T template0 "$scratch"
trap 'bash compose.sh exec -T db dropdb -U postgres --if-exists "$scratch" >/dev/null' EXIT
age -d -i "$2" "$1/database.dump.age" |
  bash compose.sh exec -T db pg_restore -U postgres -d "$scratch" --single-transaction --exit-on-error --no-owner --no-privileges
bash compose.sh exec -T db psql -X -U postgres -d "$scratch" --set ON_ERROR_STOP=on < verify-restore.sql
expected_migrations=$(for sql in ../../../db/rewards/*.sql; do
  read -r hash _ < <(sha256sum "$sql")
  printf '%s|%s\n' "${sql##*/}" "$hash"
done)
actual_migrations=$(bash compose.sh exec -T db psql -X -U postgres -d "$scratch" -Atc \
  "SELECT filename,hash FROM public.rewards_migrations ORDER BY filename")
[[ $actual_migrations == "$expected_migrations" ]] || { echo "Impronte migrazioni inattese nel ripristino." >&2; exit 1; }
echo "Ripristino verificato in un database temporaneo. Il database in uso è rimasto isolato."
