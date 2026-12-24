#!/bin/sh
set -eu
target="$1"
cd "$(git rev-parse --show-toplevel)"
export NEXT_TELEMETRY_DISABLED=1
export NEXT_PUBLIC_BUSINESS_NAME='측정상점'
export NEXT_PUBLIC_BUSINESS_REGISTRATION_NUMBER='000-00-00000'
export NEXT_PUBLIC_BUSINESS_REPRESENTATIVE='대표자'
export NEXT_PUBLIC_BUSINESS_ADDRESS='인천광역시 테스트로 1'
export NEXT_PUBLIC_BUSINESS_PHONE='010-0000-0000'
export NEXT_PUBLIC_BUSINESS_EMAIL='support@example.com'
npm run build
mkdir -p "$target"
cp -R .next/standalone/. "$target/"
cp -R .next/static "$target/.next/static"
cp -R public "$target/public"
