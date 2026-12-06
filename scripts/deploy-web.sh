#!/usr/bin/env bash
# Builds the web app for a Supabase project and uploads it to Cloudflare Pages.
#   CLOUDFLARE_API_TOKEN=... CLOUDFLARE_ACCOUNT_ID=... \
#   EXPO_PUBLIC_SUPABASE_URL=https://<ref>.supabase.co EXPO_PUBLIC_SUPABASE_ANON_KEY=<publishable key> \
#   EXPO_PUBLIC_APP_URL=https://app.baari.in ./scripts/deploy-web.sh [production|preview]
set -euo pipefail
BRANCH="${1:-production}"
: "${EXPO_PUBLIC_SUPABASE_URL:?}" "${EXPO_PUBLIC_SUPABASE_ANON_KEY:?}"
case "$EXPO_PUBLIC_SUPABASE_ANON_KEY" in
  *service_role*|sb_secret_*) echo "Refusing: that is a secret key, not the public one." >&2; exit 1 ;;
esac

pnpm --filter @baari/app build:web
npx wrangler@4 pages deploy apps/baari/dist --project-name baari --branch "$BRANCH" --commit-dirty=true
