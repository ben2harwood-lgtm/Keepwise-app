#!/usr/bin/env bash
# One-command deploy of the family testing study site (docs/study/STUDY-DEPLOY.md).
#   bash scripts/study/deploy.sh            build and deploy
#   bash scripts/study/deploy.sh --dry-run  build and package only, deploy nothing
# Never touches the "keepwise" or "keepwise-preview" Workers. Payments are test-mode only.
set -euo pipefail
cd "$(dirname "$0")/../.."
DRY=0; [ "${1:-}" = "--dry-run" ] && DRY=1

for bad in LAUNCH_ALL MEMBERSHIP_ACCESS_DAYS KEEPWISE_RELEASE NEXT_PUBLIC_PLAUSIBLE_DOMAIN KEEPWISE_PREVIEW LIBRARY_PREVIEW; do
  if [ -n "${!bad:-}" ]; then echo "Refusing: $bad is set. The study build must not set it (protocol, deploy settings)." >&2; exit 1; fi
done

set -a; . scripts/study/study.env; set +a
export KEEPWISE_STUDY=1 CI=true NEXT_TELEMETRY_DISABLED=1 WRANGLER_SEND_METRICS=false
missing=()
for need in NEXT_PUBLIC_LEGAL_ADDRESS SUPABASE_URL STRIPE_PRICE_SYSTEM; do [ -n "${!need:-}" ] || missing+=("$need"); done
if [ ${#missing[@]} -gt 0 ] && [ $DRY -eq 0 ]; then echo "Fill these in scripts/study/study.env first: ${missing[*]}" >&2; exit 1; fi
case "${SUPABASE_URL:-https://x.supabase.co}" in https://*.supabase.co) ;; *) echo "SUPABASE_URL must be https://<ref>.supabase.co" >&2; exit 1;; esac

npm ci --no-audit --no-fund
node scripts/validate-content.mjs --write-bundle-fixture
npm run build:cloudflare

if [ $DRY -eq 1 ]; then
  npx wrangler deploy --config wrangler.study.jsonc --dry-run --outdir .study-dry-run
  echo "Dry run done: nothing deployed."; exit 0
fi

# Secrets: asked for once, never written to disk. A test key only.
have=$(npx wrangler secret list --config wrangler.study.jsonc 2>/dev/null || echo "[]")
ask() { # name, pattern
  if ! grep -q "\"$1\"" <<<"$have"; then
    read -r -s -p "$1: " value; echo
    if ! [[ "$value" =~ $2 ]]; then echo "That doesn't look like $1 ($2). Nothing saved." >&2; exit 1; fi
    printf '%s' "$value" | npx wrangler secret put "$1" --config wrangler.study.jsonc
  fi
}
ask SUPABASE_ANON_KEY '^(sb_publishable_|eyJ)'
ask SUPABASE_SERVICE_ROLE_KEY '^(sb_secret_|eyJ)'
ask STRIPE_SECRET_KEY '^sk_test_[A-Za-z0-9]+$'
ask STRIPE_WEBHOOK_SECRET '^whsec_[A-Za-z0-9]{32,}$'

npx opennextjs-cloudflare populateCache remote --config wrangler.study.jsonc
npx wrangler deploy --config wrangler.study.jsonc \
  --var SUPABASE_URL:"$SUPABASE_URL" --var STRIPE_PRICE_SYSTEM:"$STRIPE_PRICE_SYSTEM"
echo "Deployed. Now run: node scripts/study/check.mjs"
