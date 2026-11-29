#!/usr/bin/env bash
set -euo pipefail
cd -- "$(dirname -- "${BASH_SOURCE[0]}")"
bash prepare-secrets.sh
bash compose.sh config --quiet
bash compose.sh build app
bash compose.sh up -d --wait db
bash compose.sh run --rm -T tools initialize
bash compose.sh up -d --wait app edge
