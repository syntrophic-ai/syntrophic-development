#!/usr/bin/env bash
set -euo pipefail
cd "$(dirname "${BASH_SOURCE[0]}")/.."

echo "── 1. Provenance & dual-axis status headers on markdown docs"
for f in README.md CHARTER.md specs/*.md; do
  if ! head -n 10 "$f" | grep -q "claim-status:" || ! head -n 10 "$f" | grep -q "operational-status:"; then
    echo "FAIL: missing dual-axis provenance header in $f"
    exit 1
  fi
done
echo "ok    all markdown files carry dual-axis provenance headers"

echo "── 2. Epistemic & naming hygiene (no 2.8x multiplier, no present-tense zone overclaim)"
hits=$(grep -rniE --include='*.md' --include='*.mjs' --include='*.json' \
  '2\.8x|zones are operational|is federated|are federated' README.md CHARTER.md specs/ src/ mechanisms/ || true)
if [ -n "$hits" ]; then
  echo "FAIL: prohibited overclaim or multiplier found:"
  echo "$hits"
  exit 1
fi
echo "ok    prose and code clean"

echo "── 3. Two-sided kernel & watched-red invariant tests"
node --test test/*.test.mjs

echo "ALL SYNTROPHIC-DEVELOPMENT GATES GREEN."
