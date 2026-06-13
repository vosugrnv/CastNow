#!/usr/bin/env bash
# Deploy Edge Function payos-confirm lên Supabase CastNow.
# Cần: supabase CLI đã login đúng tài khoản sở hữu project lknqendwggzqcoiyygdb
#       hoặc biến SUPABASE_ACCESS_TOKEN (Dashboard → Account → Access Tokens).
set -euo pipefail

ROOT="$(cd "$(dirname "$0")/.." && pwd)"
cd "$ROOT"

PROJECT_REF="${SUPABASE_PROJECT_REF:-lknqendwggzqcoiyygdb}"
FN="payos-confirm"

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
  SUPABASE=(npx supabase)
else
  echo "Cần supabase CLI hoặc npx: brew install supabase/tap/supabase"
  exit 1
fi

load_env

if [[ -z "${EXPO_PUBLIC_PAYOS_CLIENT_ID:-}" || -z "${EXPO_PUBLIC_PAYOS_API_KEY:-}" ]]; then
  echo "Thiếu EXPO_PUBLIC_PAYOS_CLIENT_ID / EXPO_PUBLIC_PAYOS_API_KEY trong .env"
  exit 1
fi

if [[ -z "${SUPABASE_ACCESS_TOKEN:-}" ]]; then
  echo "Cảnh báo: chưa set SUPABASE_ACCESS_TOKEN — dùng session supabase login."
fi

DEPLOY_ARGS=(functions deploy "$FN" --project-ref "$PROJECT_REF" --no-verify-jwt --use-api)

echo "==> Deploy function..."
if ! "${SUPABASE[@]}" "${DEPLOY_ARGS[@]}"; then
  echo ""
  echo "Deploy thất bại. Thường do CLI login sai tài khoản (403)."
  echo "  1) supabase login   (tài khoản có project CastNow)"
  echo "  2) Hoặc: export SUPABASE_ACCESS_TOKEN=<token từ supabase.com/dashboard/account/tokens>"
  echo "  3) Chạy lại: ./scripts/deploy-payos-confirm.sh"
  echo "  4) Hoặc deploy thủ công: Dashboard → Edge Functions → New → tên payos-confirm → dán supabase/functions/payos-confirm/index.ts"
  exit 1
fi

echo "==> Set secrets PayOS (SUPABASE_URL + SERVICE_ROLE tự inject trên Edge)..."
"${SUPABASE[@]}" secrets set \
  "PAYOS_CLIENT_ID=${EXPO_PUBLIC_PAYOS_CLIENT_ID}" \
  "PAYOS_API_KEY=${EXPO_PUBLIC_PAYOS_API_KEY}" \
  --project-ref "$PROJECT_REF"

echo "==> Kiểm tra endpoint..."
BASE="${EXPO_PUBLIC_SUPABASE_URL:-https://${PROJECT_REF}.supabase.co}"
BASE="${BASE%/}"
HTTP=$(curl -s -o /dev/null -w "%{http_code}" -X OPTIONS "${BASE}/functions/v1/${FN}")
if [[ "$HTTP" == "404" ]]; then
  echo "Cảnh báo: OPTIONS vẫn 404 — đợi vài giây hoặc kiểm tra Dashboard."
  exit 1
fi

echo "OK — Edge $FN phản hồi HTTP $HTTP (không còn 404)."
echo "Test nạp ví trong app sau khi thanh toán PayOS thật."
