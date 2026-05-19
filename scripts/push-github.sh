#!/usr/bin/env bash
# Push CastNow lên https://github.com/vosugrnv/CastNow.git
# Cách 1 (HTTPS): nhập Personal Access Token khi được hỏi.
# Cách 2 (SSH): thêm ~/.ssh/id_ed25519.pub vào GitHub trước, rồi chọn s.

set -euo pipefail
cd "$(dirname "$0")/.."

BRANCH="${1:-cursor/phone-otp-and-password-reset}"
REMOTE="https://github.com/vosugrnv/CastNow.git"
SSH_REMOTE="git@github.com:vosugrnv/CastNow.git"

echo "==> CastNow push → vosugrnv/CastNow"
echo "    Nhánh: $BRANCH"
echo ""

use_ssh() {
  git remote set-url origin "$SSH_REMOTE"
  if ssh -T git@github.com 2>&1 | grep -qi "successfully authenticated"; then
  git push -u origin "$BRANCH"
  git checkout main
  git merge "$BRANCH" -m "Merge $BRANCH into main"
  git push origin main
  echo ""
  echo "✓ Đã push SSH: nhánh $BRANCH và main"
  exit 0
  fi
  return 1
}

use_https_token() {
  echo "Tạo token: https://github.com/settings/tokens (quyền repo)"
  read -r -p "GitHub username [vosugrnv]: " GH_USER
  GH_USER="${GH_USER:-vosugrnv}"
  echo ""
  echo "Token — chọn MỘT cách:"
  echo "  1) Copy token trên GitHub → gõ p + Enter (lấy clipboard)"
  echo "  2) Dán thẳng token vào dòng dưới (sẽ thấy chữ) + Enter"
  read -r -p "Token (p / hoặc dán ghp_...): " token_mode
  token_mode="$(echo "$token_mode" | tr -d '\n\r\t ')"
  if [[ "$token_mode" == "p" || "$token_mode" == "P" ]]; then
    GH_TOKEN="$(pbpaste | tr -d '\n\r\t ')"
    echo "  → Đã lấy ${#GH_TOKEN} ký tự từ clipboard."
  elif [[ "$token_mode" == ghp_* || "$token_mode" == github_pat_* ]]; then
    GH_TOKEN="$token_mode"
    echo "  → Đã nhận token (${#GH_TOKEN} ký tự)."
  else
    read -r -s -p "Hoặc dán ẩn (Cmd+V không hiện) rồi Enter: " GH_TOKEN
    echo ""
  fi
  if [[ -z "$GH_TOKEN" ]]; then
    echo "Token trống — hủy."
    exit 1
  fi
  git remote set-url origin "$REMOTE"
  git push "https://${GH_USER}:${GH_TOKEN}@github.com/vosugrnv/CastNow.git" "$BRANCH:$BRANCH"
  git checkout main
  git merge "$BRANCH" -m "Merge $BRANCH into main"
  git push "https://${GH_USER}:${GH_TOKEN}@github.com/vosugrnv/CastNow.git" main:main
  git remote set-url origin "$REMOTE"
  echo ""
  echo "✓ Đã push HTTPS: nhánh $BRANCH và main"
}

if [[ "${PUSH_MODE:-}" == "ssh" ]]; then
  pbcopy < ~/.ssh/id_ed25519.pub 2>/dev/null || true
  echo "SSH public key đã copy clipboard (nếu có pbcopy)."
  echo "Thêm tại: https://github.com/settings/ssh/new"
  read -r -p "Nhấn Enter sau khi đã thêm SSH key trên GitHub..."
  use_ssh
fi

echo "Chọn:"
echo "  1) HTTPS + Personal Access Token (khuyên dùng)"
echo "  2) SSH (cần thêm key trước)"
read -r -p "Lựa chọn [1]: " choice
choice="${choice:-1}"

case "$choice" in
  2)
    pbcopy < ~/.ssh/id_ed25519.pub 2>/dev/null || cat ~/.ssh/id_ed25519.pub
    echo ""
    echo "Key 1 dòng (ssh-ed25519 ...). Đã copy clipboard nếu có pbcopy."
    open "https://github.com/settings/ssh/new" 2>/dev/null || true
    read -r -p "Nhấn Enter sau khi đã thêm SSH key..."
    use_ssh
    ;;
  *)
    use_https_token
    ;;
esac
