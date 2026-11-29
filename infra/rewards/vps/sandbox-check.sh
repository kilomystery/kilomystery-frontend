#!/usr/bin/env bash
set -euo pipefail
cd -- "$(dirname -- "${BASH_SOURCE[0]}")/../../.."
# The native database override may wipe its test schema. Always use the in-memory fixture here.
unset REWARDS_TEST_LOCAL_DATABASE_URL
node --test tests/rewards.test.cjs tests/rewards-preview-security.test.cjs tests/rewards-draw.test.cjs
