#!/usr/bin/env bash
# One-time setup of the signed store builds, run on Ben's Mac (signed in to GitHub with `gh auth login`).
# It makes the protected GitHub environment "store-release" (Ben must approve every signed run) and puts the signing
# secrets in it. Nothing is printed, pasted or committed: the Android upload key is generated here and goes
# straight into GitHub, and the Apple key is read from the .p8 file Apple gave you.
#
#   bash mobile/scripts/setup-store-release.sh android
#   bash mobile/scripts/setup-store-release.sh apple --key-file ~/Downloads/AuthKey_ABC123DEFG.p8 \
#        --key-id ABC123DEFG --issuer-id 69a6de70-xxxx-xxxx-xxxx-xxxxxxxxxxxx --team-id 1A2B3C4D5E
#   bash mobile/scripts/setup-store-release.sh play --json-file ~/Downloads/keepwise-play-service-account.json
#
# DRY_RUN=1 does everything except talk to GitHub (used to test the key generation).
set -euo pipefail
REPO="${REPO:-ben2harwood-lgtm/Keepwise-app}"
ENVIRONMENT="store-release"
KEYS="${KEYS_DIR:-$HOME/KeepWise-keys}"
DRY="${DRY_RUN:-0}"

gh_do() { if [ "$DRY" = 1 ]; then echo "[dry run] gh $*" >&2; cat >/dev/null || true; else gh "$@"; fi; }
need() { command -v "$1" >/dev/null || { echo "Missing tool: $1" >&2; exit 1; }; }

# Collect all pages before deleting anything, since deletion changes page boundaries.
read_policies() {
  gh api --paginate "$1" | jq -es '
    [.[].branch_policies[]] as $rules
    | if length > 0 and all(.[]; (.branch_policies | type) == "array" and .total_count == ($rules | length))
      then $rules else error("Incomplete deployment policy list") end'
}

ultimate_only() {
  jq -e 'map({type, name}) == [{type: "branch", name: "ultimate"}]' >/dev/null
}

ensure_environment() {
  [ "$DRY" = 1 ] && { echo "[dry run] would configure and verify $ENVIRONMENT" >&2; return; }
  need jq
  local api="repos/$REPO/environments/$ENVIRONMENT" policies ids id
  local endpoint="$api/deployment-branch-policies"
  if [[ ! "${BEN_GITHUB_ID:-}" =~ ^[1-9][0-9]*$ ]] || [[ "$(gh api user --jq .id)" != "$BEN_GITHUB_ID" ]]; then
    echo "Set BEN_GITHUB_ID to Ben's independently confirmed numeric GitHub ID and sign in as Ben." >&2
    exit 1
  fi
  gh api -X PUT "$api" \
    -F "reviewers[][type]=User" -F "reviewers[][id]=$BEN_GITHUB_ID" \
    -F "deployment_branch_policy[protected_branches]=false" -F "deployment_branch_policy[custom_branch_policies]=true" >/dev/null

  policies=$(read_policies "$endpoint")
  if ! ultimate_only <<< "$policies"; then
    ids=$(jq -r '.[].id | if type == "number" and (tostring | test("^[1-9][0-9]*$"))
      then . else error("Invalid deployment policy ID") end' <<< "$policies")
    for id in $ids; do
      gh api -X DELETE "$endpoint/$id" >/dev/null
    done
    gh api -X POST "$endpoint" -f name=ultimate -f type=branch >/dev/null
    policies=$(read_policies "$endpoint")
    ultimate_only <<< "$policies" || { echo "Expected only the ultimate branch." >&2; exit 1; }
  fi
  gh api "$api" | jq -e --argjson ben "$BEN_GITHUB_ID" '
    .deployment_branch_policy.custom_branch_policies == true
    and .deployment_branch_policy.protected_branches == false
    and ([.protection_rules[] | select(.type == "required_reviewers") | .reviewers[]
          | {type, id: .reviewer.id}] == [{type: "User", id: $ben}])' >/dev/null || {
    echo "Could not verify Ben as sole reviewer and custom branch restrictions." >&2
    exit 1
  }
  echo "Verified $ENVIRONMENT: only the ultimate branch, with Ben as required reviewer."
}

set_secret() { # name, value-on-stdin
  gh_do secret set "$1" --env "$ENVIRONMENT" -R "$REPO"
}

cmd="${1:-}"; shift || true
case "$cmd" in
  android)
    need keytool; need openssl; need base64
    [ "$DRY" = 1 ] || need gh
    umask 077; mkdir -p "$KEYS"
    jks="$KEYS/keepwise-upload.jks"
    [ -e "$jks" ] && { echo "$jks already exists: keep it, don't make a second key." >&2; exit 1; }
    ensure_environment
    pass="$(openssl rand -base64 36 | tr -dc 'A-Za-z0-9' | head -c 32)"
    KW_UPLOAD_PASS="$pass" keytool -genkeypair -keystore "$jks" -alias keepwise-upload -keyalg RSA -keysize 4096 -validity 9125 \
      -storepass:env KW_UPLOAD_PASS -keypass:env KW_UPLOAD_PASS -dname "CN=KeepWise, O=FRM SYSTEMS LTD, C=GB" >/dev/null 2>&1
    printf '%s' "$pass" > "$KEYS/keepwise-upload.password"
    base64 < "$jks" | tr -d '\n' | set_secret ANDROID_KEYSTORE_B64
    printf '%s' "$pass" | set_secret ANDROID_KEYSTORE_PASSWORD
    printf '%s' "keepwise-upload" | set_secret ANDROID_KEY_ALIAS
    echo "Android upload key made in $KEYS (keepwise-upload.jks and keepwise-upload.password)."
    echo "BACK BOTH UP NOW to your password manager or an encrypted drive. Losing it means asking Google to reset the upload key."
    ;;
  apple)
    key_file=""; key_id=""; issuer=""; team=""
    while [ $# -gt 0 ]; do case "$1" in
      --key-file) key_file="$2"; shift 2;; --key-id) key_id="$2"; shift 2;;
      --issuer-id) issuer="$2"; shift 2;; --team-id) team="$2"; shift 2;;
      *) echo "Unknown option $1" >&2; exit 1;; esac; done
    [ -f "$key_file" ] && [ -n "$key_id" ] && [ -n "$issuer" ] && [ -n "$team" ] || { echo "Need --key-file --key-id --issuer-id --team-id" >&2; exit 1; }
    grep -q "BEGIN PRIVATE KEY" "$key_file" || { echo "That doesn't look like an App Store Connect .p8 key." >&2; exit 1; }
    [ "$DRY" = 1 ] || need gh
    ensure_environment
    set_secret ASC_KEY_P8 < "$key_file"
    printf '%s' "$key_id" | set_secret ASC_KEY_ID
    printf '%s' "$issuer" | set_secret ASC_ISSUER_ID
    printf '%s' "$team" | set_secret APPLE_TEAM_ID
    echo "Apple secrets saved. Keep the .p8 file safe (Apple only lets you download it once)."
    ;;
  play)
    json=""
    while [ $# -gt 0 ]; do case "$1" in --json-file) json="$2"; shift 2;; *) echo "Unknown option $1" >&2; exit 1;; esac; done
    [ -f "$json" ] && grep -q '"private_key"' "$json" || { echo "Need --json-file with the Play service account key." >&2; exit 1; }
    [ "$DRY" = 1 ] || need gh
    ensure_environment
    set_secret PLAY_SERVICE_ACCOUNT_JSON < "$json"
    echo "Play service account saved."
    ;;
  *) sed -n 2,14p "$0"; exit 1;;
esac
