#!/usr/bin/env bash
# Deploys the database and Edge Functions to a Supabase project.
#   SUPABASE_ACCESS_TOKEN=... SUPABASE_YES=1 ./scripts/deploy-supabase.sh <project-ref>
# Never pushes supabase/config.jsonc: it holds local-only test OTP numbers. Production auth settings
# and secrets are set separately (docs/runbooks/deploy.md).
set -euo pipefail
REF="${1:?usage: deploy-supabase.sh <project-ref>}"

npx supabase link --project-ref "$REF"
npx supabase db push --remote          # applies new files in supabase/migrations (never seed.sql)
npx supabase functions deploy billing --remote
# These two are called with a shared secret / Razorpay signature, not a user login.
npx supabase functions deploy notify --remote --no-verify-jwt
npx supabase functions deploy razorpay-webhook --remote --no-verify-jwt
npx supabase functions deploy send-sms-hook --remote --no-verify-jwt
echo "Deployed database and functions to $REF."
