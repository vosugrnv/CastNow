#!/usr/bin/env bash
# Deploy Edge Function expo-push-notify (Expo Push khi INSERT app_notifications).
# Cần: supabase login hoặc SUPABASE_ACCESS_TOKEN.
set -euo pipefail

ROOT="$(cd "$(dirname "$0")/.." && pwd)"
cd "$ROOT"

PROJECT_REF="${SUPABASE_PROJECT_REF:-lknqendwggzqcoiyygdb}"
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

if [[ -n "${SUPABASE_ACCESS_TOKEN:-}" ]]; then
  echo "==> Auth: SUPABASE_ACCESS_TOKEN (từ .env — không in giá trị)"
else
  echo "==> Auth: phiên supabase login (không thấy SUPABASE_ACCESS_TOKEN trong .env)"
fi

DEPLOY_ARGS=(functions deploy "$FN" --project-ref "$PROJECT_REF" --no-verify-jwt --use-api)

echo "==> Deploy function..."
if ! "${SUPABASE[@]}" "${DEPLOY_ARGS[@]}"; then
  echo ""
  echo "Deploy thất bại."
  echo "  • Trình duyệt / webhook báo NOT_FOUND → function chưa deploy lên project ref: $PROJECT_REF"
  echo "  • 403 → tài khoản/token không có quyền deploy project này. Làm một trong hai:"
  echo "      1) Thêm vào .env (không commit git):"
  echo "         SUPABASE_ACCESS_TOKEN=sbp_...   ← https://supabase.com/dashboard/account/tokens"
  echo "      2) Hoặc: npm run supabase:login (đúng tài khoản sở hữu project CastNow)"
  echo "  Sau đó chạy lại: npm run deploy:expo-push-notify"
  echo ""
  exit 1
fi

echo "==> Set secret NOTIFY_PUSH_WEBHOOK_SECRET..."
"${SUPABASE[@]}" secrets set "NOTIFY_PUSH_WEBHOOK_SECRET=${NOTIFY_PUSH_WEBHOOK_SECRET}" --project-ref "$PROJECT_REF"

echo "OK — Edge đã deploy (bundle qua API, không cần Docker). Bước tiếp: Database Webhook INSERT app_notifications — scripts/HUONG_DAN_EXPO_PUSH.txt"
