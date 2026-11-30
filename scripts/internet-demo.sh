#!/bin/bash
# ==============================================================================
# UniRequest-OS - Hướng dẫn & Khởi chạy Demo qua Internet HTTPS (Chung kết)
# Hỗ trợ: Cloudflare Quick Tunnel (mặc định), ngrok (nội bộ không lưu token trong repo),
#         và Caddy Automatic HTTPS cho VPS có domain thật.
# ==============================================================================
set -euo pipefail

MODE="${1:-tunnel}"

echo "=================================================="
echo "🌐 UniRequest-OS Internet HTTPS Demo Launcher"
echo "=================================================="

case "$MODE" in
  caddy)
    if [ -z "${PUBLIC_DOMAIN:-}" ]; then
      echo "Vui lòng truyền PUBLIC_DOMAIN (VD: PUBLIC_DOMAIN=unirequest.domain.vn bash scripts/internet-demo.sh caddy)"
      exit 1
    fi
    echo "🚀 Khởi chạy Caddy Automatic HTTPS cho domain: https://${PUBLIC_DOMAIN}"
    docker compose --profile internet up -d --build frontend backend caddy
    echo "✅ Đã bật Caddy HTTPS! Truy cập: https://${PUBLIC_DOMAIN}"
    ;;

  ngrok)
    if ! command -v ngrok >/dev/null 2>&1; then
      echo "ℹ️  Chưa cài đặt ngrok trên máy."
      echo "Cài nhanh trên Ubuntu/WSL: sudo snap install ngrok"
      echo "Sau đó cấu hình token cục bộ ngoài repo (KHÔNG lưu token vào mã nguồn/.env):"
      echo "  ngrok config add-authtoken <NGROK_AUTHTOKEN_CUA_BAN>"
      exit 1
    fi
    echo "🌐 Mở ngrok HTTPS Tunnel trỏ trực tiếp vào Same-Origin Proxy (:3000)..."
    echo "   - Giữ nguyên Host header mặc định để Keycloak SSO (/auth), API (/api) & Socket.IO dùng chung 1 origin HTTPS."
    echo "   - Token đọc từ cấu hình cá nhân trên máy (~/.config/ngrok/ngrok.yml), tuyệt đối không lưu trong repo."
    exec ngrok http 3000
    ;;

  tunnel|cloudflared)
    if ! command -v cloudflared >/dev/null 2>&1; then
      echo "ℹ️  Chưa cài đặt cloudflared trên máy."
      echo "Bạn có thể chọn một trong các cách sau:"
      echo "  1) Cài nhanh cloudflared: curl -fsSL https://github.com/cloudflare/cloudflared/releases/latest/download/cloudflared-linux-amd64 -o ~/.local/bin/cloudflared && chmod +x ~/.local/bin/cloudflared"
      echo "  2) Dùng ngrok: bash scripts/internet-demo.sh ngrok"
      echo "  3) Dùng SSH HTTPS dự phòng (không cần cài): ssh -p 443 -R0:localhost:3000 qr@a.pinggy.io"
      echo "  4) Hoặc chạy trên VPS có domain thật: PUBLIC_DOMAIN=unirequest.domain.vn bash scripts/internet-demo.sh caddy"
      exit 0
    fi

    echo "🌐 Mở Cloudflare Quick Tunnel HTTPS trỏ trực tiếp vào Same-Origin Proxy (:3000)..."
    echo "   Mọi luồng UI, Keycloak SSO (/auth), REST API (/api), Socket.IO & MinIO đều chạy qua 1 link HTTPS duy nhất!"
    echo "   (Nếu máy chủ Cloudflare báo 429 rate-limit, hãy chuyển sang: bash scripts/internet-demo.sh ngrok)"
    exec cloudflared tunnel --url http://localhost:3000
    ;;

  *)
    echo "Cách dùng: bash scripts/internet-demo.sh [tunnel|ngrok|caddy]"
    exit 1
    ;;
esac
