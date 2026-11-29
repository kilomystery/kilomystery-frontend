#!/usr/bin/env bash
set -euo pipefail
umask 077
dir=${REWARDS_VPS_SECRET_DIR:-/etc/kilomystery-rewards/secrets}
if [[ -L "$dir" || -L "$dir/postgres-password" ]]; then
  echo "Usare una directory di segreti dedicata e un file regolare." >&2
  exit 1
fi
install -d -m 0700 "$dir"
if [[ ! -e "$dir/postgres-password" ]]; then
  # Docker Compose bind-mounts this file. The parent remains accessible only to its owner.
  (set -o noclobber; openssl rand -hex 32 > "$dir/postgres-password")
  chmod 0444 "$dir/postgres-password"
fi
if [[ ! -f "$dir/postgres-password" || ! -r "$dir/postgres-password" ]]; then
  echo "Usare una directory di segreti dedicata e un file regolare." >&2
  exit 1
fi
