#!/usr/bin/env bash
# Deploy Edge Function translate-content (dịch nội dung tin casting VI → EN).
# Cần: migration 021 đã chạy trên project.
# Auth: supabase login HOẶC export SUPABASE_ACCESS_TOKEN=...
set -euo pipefail

ROOT="$(cd "$(dirname "$0")/.." && pwd)"
cd "$ROOT"

PROJECT_REF="${SUPABASE_PROJECT_REF:-lknqendwggzqcoiyygdb}"
FN="translate-content"

echo "==> Project ref: $PROJECT_REF"
echo "==> Function: $FN"

if command -v supabase >/dev/null 2>&1; then
  SUPABASE=(supabase)
elif command -v npx >/dev/null 2>&1; then
  SUPABASE=(npx supabase)
else
  echo "Cần supabase CLI: brew install supabase/tap/supabase"
  exit 1
fi

if [[ -z "${SUPABASE_ACCESS_TOKEN:-}" ]]; then
  echo "Gợi ý: export SUPABASE_ACCESS_TOKEN từ Dashboard → Account → Access Tokens"
fi

echo "==> Deploy function..."
if ! "${SUPABASE[@]}" functions deploy "$FN" --project-ref "$PROJECT_REF" --use-api; then
  echo ""
  echo "Deploy thất bại. Thử:"
  echo "  1) supabase login"
  echo "  2) export SUPABASE_ACCESS_TOKEN=<token>"
  echo "  3) ./scripts/deploy-translate-content.sh"
  echo "  4) Hoặc Dashboard → Edge Functions → Deploy → dán supabase/functions/translate-content/index.ts"
  exit 1
fi

if [[ -n "${GOOGLE_TRANSLATE_API_KEY:-}" ]]; then
  echo "==> Set secret GOOGLE_TRANSLATE_API_KEY..."
  "${SUPABASE[@]}" secrets set \
    "GOOGLE_TRANSLATE_API_KEY=${GOOGLE_TRANSLATE_API_KEY}" \
    --project-ref "$PROJECT_REF"
else
  echo "==> Không có GOOGLE_TRANSLATE_API_KEY — Edge dùng MyMemory (miễn phí, có giới hạn)."
  echo "    Để chất lượng tốt hơn: export GOOGLE_TRANSLATE_API_KEY=... rồi chạy lại script."
fi

echo "==> Kiểm tra endpoint (OPTIONS)..."
BASE="${EXPO_PUBLIC_SUPABASE_URL:-https://${PROJECT_REF}.supabase.co}"
if [[ -f .env ]]; then
  while IFS= read -r line || [[ -n "$line" ]]; do
    line="${line%$'\r'}"
    [[ "$line" =~ ^EXPO_PUBLIC_SUPABASE_URL=(.*)$ ]] && BASE="${BASH_REMATCH[1]}" && break
  done < .env
fi
BASE="${BASE%/}"
HTTP=$(curl -s -o /dev/null -w "%{http_code}" -X OPTIONS "${BASE}/functions/v1/${FN}" || echo "000")
if [[ "$HTTP" == "404" ]]; then
  echo "Cảnh báo: OPTIONS trả $HTTP — đợi 30s rồi thử lại hoặc xem Dashboard."
else
  echo "OK — Edge $FN phản hồi HTTP $HTTP."
fi

echo ""
echo "Tiếp theo trong app:"
echo "  • Cài đặt → Ngôn ngữ → English"
echo "  • Đăng tin casting mới (sau thanh toán ví) — địa chỉ/ghi chú sẽ được dịch nền"
echo "  • Tin demo local: đã có sẵn bản EN trong mock"
echo "  • Tin cũ trên DB: chạy ./scripts/backfill-job-translations.sh (tuỳ chọn)"
