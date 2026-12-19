#!/usr/bin/env bash
# Applies KeepWise's SQL files, in order and once each, to a NEW Supabase project made only for the study.
#   STUDY_DB_URL='postgresql://postgres:<password>@db.<ref>.supabase.co:5432/postgres' bash scripts/study/supabase-setup.sh
# The connection string is in Supabase: Project Settings > Database > Connection string (URI). Never the production project.
set -euo pipefail
cd "$(dirname "$0")/../.."
: "${STUDY_DB_URL:?Set STUDY_DB_URL to the study project's connection string}"
command -v psql >/dev/null || { echo "psql is needed (macOS: brew install libpq && brew link --force libpq)" >&2; exit 1; }
files=$(node -e 'import("./scripts/local-stack/config.mjs").then(m => console.log(m.SQL_FILES.join("\n")))')
for f in $files; do
  echo "Applying $f"
  psql "$STUDY_DB_URL" -v ON_ERROR_STOP=1 -q -f "$f"
done
echo "Done. Next: the sign-in email template and return addresses (docs/study/STUDY-DEPLOY.md, step 3)."
