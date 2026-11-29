#!/usr/bin/env bash
set -euo pipefail
cd -- "$(dirname -- "${BASH_SOURCE[0]}")"
if [[ $# != 2 || $1 != --approved-preview-draft || ! -f $2 || -L $2 ]]; then
  echo "Uso: import-neon.sh --approved-preview-draft /percorso/protetto/uri-neon" >&2
  exit 2
fi
[[ $(stat -c '%a' -- "$2") == 600 ]] || { echo "Il file URI deve avere permessi 0600." >&2; exit 2; }
bash compose.sh run --rm -T neon-import import-preview-draft < "$2"
