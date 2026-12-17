#!/usr/bin/env bash
set -e

echo "🔨 Building project..."
npm run build

echo "🚀 Deploying to Cloudflare Pages..."
# NOTE: compatibility_date and compatibility_flags are configured in wrangler.toml.
# wrangler pages deploy reads them automatically from wrangler.toml (pages_build_output_dir).
# Do NOT pass --compatibility-flags on the CLI — wrangler pages deploy does not support it.
#
# Clear the stale config reference so wrangler does not panic.
rm -f .wrangler/deploy/config.json
rm -f .wrangler/deploy/config.json
npx wrangler pages deploy dist \
  --project-name nexoradigitalsolutions \
  --branch main \
  --commit-dirty=true

echo "✅ Deployed! Visit: https://nexoradigitalsolutions.pages.dev"
