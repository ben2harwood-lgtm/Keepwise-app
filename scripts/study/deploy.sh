#!/usr/bin/env bash
# One-command deploy of the family testing study site (docs/study/STUDY-DEPLOY.md).
#   bash scripts/study/deploy.sh            build and deploy
#   bash scripts/study/deploy.sh --dry-run  build and package only, deploy nothing
# Never touches the "keepwise" or "keepwise-preview" Workers. Payments are test-mode only.
set -euo pipefail
cd "$(dirname "$0")/../.."
DRY=0; [ "${1:-}" = "--dry-run" ] && DRY=1

FORBIDDEN="LAUNCH_ALL MEMBERSHIP_ACCESS_DAYS KEEPWISE_RELEASE NEXT_PUBLIC_PLAUSIBLE_DOMAIN KEEPWISE_PREVIEW LIBRARY_PREVIEW STRIPE_PRICE_MONTH STRIPE_PRICE_PLUS_YEAR"
refuse_set() { # checked after every source of settings is loaded
  for bad in $FORBIDDEN; do
    if [ -n "${!bad:-}" ]; then echo "Refusing: $bad is set ($1). The study build must not set it (protocol, deploy settings)." >&2; exit 1; fi
  done
}
refuse_set "shell"
# Next also reads these files during the build; none may carry a forbidden setting.
for f in .env .env.local .env.production .env.production.local; do
  [ -f "$f" ] || continue
  for bad in $FORBIDDEN; do
    if grep -Eq "^[[:space:]]*(export[[:space:]]+)?$bad[[:space:]]*=" "$f"; then echo "Refusing: $bad is in $f, which the build would read." >&2; exit 1; fi
  done
done

set -a; . scripts/study/study.env; set +a
refuse_set "scripts/study/study.env"
export KEEPWISE_STUDY=1 CI=true NEXT_TELEMETRY_DISABLED=1 WRANGLER_SEND_METRICS=false
missing=()
for need in NEXT_PUBLIC_LEGAL_NAME NEXT_PUBLIC_COMPANY_NUMBER NEXT_PUBLIC_REGISTERED_OFFICE NEXT_PUBLIC_LEGAL_ADDRESS SUPABASE_URL STRIPE_PRICE_SYSTEM; do
  [ -n "${!need:-}" ] || missing+=("$need")
done
if [ ${#missing[@]} -gt 0 ] && [ $DRY -eq 0 ]; then echo "Set these before deploying (see docs/study/STUDY-DEPLOY.md): ${missing[*]}" >&2; exit 1; fi
case "${SUPABASE_URL:-https://x.supabase.co}" in https://*.supabase.co) ;; *) echo "SUPABASE_URL must be https://<ref>.supabase.co" >&2; exit 1;; esac

npm ci --no-audit --no-fund
node scripts/validate-content.mjs --write-bundle-fixture
npm run build:cloudflare

if [ $DRY -eq 1 ]; then
  npx wrangler deploy --config wrangler.study.jsonc --dry-run --outdir .study-dry-run
  echo "Dry run done: nothing deployed."; exit 0
fi

# The Worker must hold no forbidden setting as a secret (they would reach middleware at runtime).
have=$(npx wrangler secret list --config wrangler.study.jsonc 2>/dev/null || echo "[]")
for bad in $FORBIDDEN; do
  if grep -q "\"$bad\"" <<<"$have"; then
    echo "Refusing: the keepwise-study Worker has a secret named $bad. Remove it: npx wrangler secret delete $bad --config wrangler.study.jsonc" >&2; exit 1
  fi
done
# Secrets: never written to disk. Supabase and webhook secrets are asked for once; the Stripe key is asked for on
# every deploy and checked with Stripe itself, so a live key can never stay installed.
ask() { # name, pattern
  if ! grep -q "\"$1\"" <<<"$have"; then
    read -r -s -p "$1: " value; echo
    if ! [[ "$value" =~ $2 ]]; then echo "That doesn't look like $1 ($2). Nothing saved." >&2; exit 1; fi
    printf '%s' "$value" | npx wrangler secret put "$1" --config wrangler.study.jsonc
  fi
}
ask SUPABASE_ANON_KEY '^(sb_publishable_|eyJ)'
ask SUPABASE_SERVICE_ROLE_KEY '^(sb_secret_|eyJ)'
read -r -s -p "STRIPE_SECRET_KEY (sk_test_...): " stripe_key; echo
if ! [[ "$stripe_key" =~ ^sk_test_[A-Za-z0-9]+$ ]]; then echo "Only a Stripe test key (sk_test_...) is allowed. Nothing saved." >&2; exit 1; fi
if ! curl -fsS -u "$stripe_key:" https://api.stripe.com/v1/balance | grep -Eq '"livemode":[[:space:]]*false'; then
  echo "Stripe didn't confirm this as a test-mode key. Nothing saved." >&2; exit 1
fi
printf '%s' "$stripe_key" | npx wrangler secret put STRIPE_SECRET_KEY --config wrangler.study.jsonc
unset stripe_key
ask STRIPE_WEBHOOK_SECRET '^whsec_[A-Za-z0-9]{32,}$'

npx opennextjs-cloudflare populateCache remote --config wrangler.study.jsonc
npx wrangler deploy --config wrangler.study.jsonc \
  --var SUPABASE_URL:"$SUPABASE_URL" --var STRIPE_PRICE_SYSTEM:"$STRIPE_PRICE_SYSTEM"
echo "Deployed. Now run: node scripts/study/check.mjs"
