# Chạy Metro + dev client trên 8081 (Windows / PowerShell).
# - Giải phóng cổng 8081 (Metro cũ).
# - Gỡ alias "r" của PowerShell (Invoke-History) để phím r reload được gửi cho Expo khi Metro đang chạy.

Set-Location (Join-Path $PSScriptRoot "..")

# PowerShell mặc định: phím r = Invoke-History — tranh với Expo reload.
Remove-Item Alias:r -Force -ErrorAction SilentlyContinue

if (-not (Get-Command npx -ErrorAction SilentlyContinue)) {
  Write-Error "Không tìm thấy npx (cần Node.js trên PATH)."
  exit 1
}

npx kill-port 8081 2>$null
Write-Host "Starting Expo on port 8081 (dev client)..." -ForegroundColor Cyan
npx expo start --dev-client --port 8081
