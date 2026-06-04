#!/usr/bin/env bash
# Dịch lại tin casting đã có trên DB (cột *_en trống).
# Cần: migration 021, Edge translate-content đã deploy.
set -euo pipefail

ROOT="$(cd "$(dirname "$0")/.." && pwd)"
cd "$ROOT"

if [[ ! -f .env ]]; then
  echo "Thiếu .env"
  exit 1
fi

while IFS= read -r line || [[ -n "$line" ]]; do
  line="${line%$'\r'}"
  [[ -z "$line" || "$line" =~ ^[[:space:]]*# ]] && continue
  [[ "$line" =~ ^([A-Za-z_][A-Za-z0-9_]*)=(.*)$ ]] || continue
  export "${BASH_REMATCH[1]}=${BASH_REMATCH[2]}"
done < .env

PROJECT_REF="${SUPABASE_PROJECT_REF:-haqjormtknleryjztksd}"
BASE="${EXPO_PUBLIC_SUPABASE_URL:-https://${PROJECT_REF}.supabase.co}"
BASE="${BASE%/}"
SRK="${SUPABASE_SERVICE_ROLE_KEY:-}"

if [[ -z "$SRK" ]]; then
  echo "Thêm SUPABASE_SERVICE_ROLE_KEY vào .env (Dashboard → Settings → API → service_role secret)"
  exit 1
fi

export BASE SRK

echo "==> Lấy tin từ marketplace_job_posts..."
JOBS=$(curl -s "${BASE}/rest/v1/marketplace_job_posts?select=id,service_title,address_label,address_detail,note,service_title_en,address_label_en&order=created_at.desc&limit=50" \
  -H "apikey: ${SRK}" \
  -H "Authorization: Bearer ${SRK}")

python3 <<'PY'
import json, os, sys, urllib.request

base = os.environ["BASE"].rstrip("/")
srk = os.environ["SRK"]
fn_url = f"{base}/functions/v1/translate-content"
rpc_url = f"{base}/rest/v1/rpc/app_update_job_translations"

raw = sys.stdin.read() if not sys.argv[1:] else open(sys.argv[1]).read()
jobs = json.loads(raw)

need = [
    j for j in jobs
    if not (j.get("service_title_en") or "").strip()
    or not (j.get("address_label_en") or "").strip()
]
print(f"Tổng {len(jobs)} tin, cần backfill: {len(need)}")
if not need:
    sys.exit(0)

def post(url, payload):
    body = json.dumps(payload).encode()
    req = urllib.request.Request(
        url,
        data=body,
        headers={
            "Content-Type": "application/json",
            "Authorization": f"Bearer {srk}",
            "apikey": srk,
        },
        method="POST",
    )
    with urllib.request.urlopen(req, timeout=90) as res:
        return json.loads(res.read().decode())

for job in need:
    jid = job["id"]
    texts = [
        job.get("address_label") or "",
        job.get("address_detail") or "",
        job.get("note") or "",
    ]
    try:
        data = post(fn_url, {"texts": texts, "source": "vi", "target": "en"})
        tr = data.get("translations") or []
    except Exception as e:
        print(f"SKIP {jid}: translate — {e}")
        continue
    payload = {
        "p_job_id": jid,
        "p_service_title_en": (job.get("service_title_en") or job.get("service_title") or "").strip() or None,
        "p_address_label_en": (tr[0] if len(tr) > 0 else "").strip() or None,
        "p_address_detail_en": (tr[1] if len(tr) > 1 else "").strip() or None,
        "p_note_en": (tr[2] if len(tr) > 2 else "").strip() or None,
    }
    try:
        post(rpc_url, payload)
        print(f"OK {jid}")
    except Exception as e:
        print(f"SKIP {jid}: rpc — {e}")

print("Xong.")
PY
<<<"$JOBS"
