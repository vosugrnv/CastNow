#!/usr/bin/env bash
# Deploy Edge Function expo-push-notify (Expo Push khi INSERT app_notifications).
# Cần: supabase login hoặc SUPABASE_ACCESS_TOKEN.
set -euo pipefail

ROOT="$(cd "$(dirname "$0")/.." && pwd)"
cd "$ROOT"

PROJECT_REF="${SUPABASE_PROJECT_REF:-haqjormtknleryjztksd}"
FN="expo-push-notify"

load_env() {
  if [[ ! -f .env ]]; then
    echo "Thiếu .env — copy từ .env.example"
    exit 1
  fi
  while IFS= read -r line || [[ -n "$line" ]]; do
    line="${line%$'\r'}"
    [[ -z "$line" || "$line" =~ ^[[:space:]]*# ]] && continue
    [[ "$line" =~ ^([A-Za-z_][A-Za-z0-9_]*)=(.*)$ ]] || continue
    export "${BASH_REMATCH[1]}=${BASH_REMATCH[2]}"
  done < .env
}

echo "==> Project ref: $PROJECT_REF"
echo "==> Function: $FN"

if command -v supabase >/dev/null 2>&1; then
  SUPABASE=(supabase)
elif command -v npx >/dev/null 2>&1; then
  # --yes: không hỏi “Ok to proceed?” khi lần đầu tải supabase qua npx
  SUPABASE=(npx --yes supabase)
else
  echo "Cần supabase CLI: brew install supabase/tap/supabase"
  exit 1
fi

load_env

if [[ -z "${NOTIFY_PUSH_WEBHOOK_SECRET:-}" ]]; then
  echo "Thiếu NOTIFY_PUSH_WEBHOOK_SECRET trong .env (chuỗi ngẫu nhiên dài, trùng với header Webhook trong Dashboard)."
  exit 1
fi

DEPLOY_ARGS=(functions deploy "$FN" --project-ref "$PROJECT_REF" --no-verify-jwt)

echo "==> Deploy function..."
if ! "${SUPABASE[@]}" "${DEPLOY_ARGS[@]}"; then
  echo "Deploy thất bại — kiểm tra supabase login / SUPABASE_ACCESS_TOKEN."
  exit 1
fi

echo "==> Set secret NOTIFY_PUSH_WEBHOOK_SECRET..."
"${SUPABASE[@]}" secrets set "NOTIFY_PUSH_WEBHOOK_SECRET=${NOTIFY_PUSH_WEBHOOK_SECRET}" --project-ref "$PROJECT_REF"

echo "OK — Xem scripts/HUONG_DAN_EXPO_PUSH.txt để tạo Database Webhook (INSERT app_notifications)."
