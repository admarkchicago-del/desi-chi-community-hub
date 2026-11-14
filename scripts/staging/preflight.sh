#!/usr/bin/env bash
# STAGING-ONLY fail-closed preflight. Exit non-zero unless this copy targets the approved staging backend.
set -euo pipefail
APPROVED=aixgvkpakcwjudcrofxb; FORBIDDEN=bcimdzwqgpkrfexutmoo
fail(){ echo "PREFLIGHT FAIL: $*" >&2; exit 1; }
grep -q "^VITE_SUPABASE_PROJECT_ID=\"\?$APPROVED\"\?$" .env || fail ".env project id is not $APPROVED"
grep -q "project_id = \"$APPROVED\"" supabase/config.toml || fail "config.toml project id mismatch"
grep -qi "$FORBIDDEN" .env supabase/config.toml && fail "forbidden source ref present in config"
if rg -q "$FORBIDDEN" src supabase/functions --glob '!src/test/**' --glob '!**/*.md' --glob '!src/lib/staging/environment.ts'; then fail "forbidden source ref in executable code"; fi
URL=$(grep '^VITE_SUPABASE_URL=' .env | cut -d= -f2- | tr -d '"')
case "$URL" in *supabase.co*|*"$FORBIDDEN"*) fail "unexpected backend URL host";; esac
echo "PREFLIGHT OK: target $APPROVED ($URL)"
