#!/bin/bash
# 将本地 Demo 暴露给外网客户（内网穿透）
# 用法：先 ./start.sh 启动服务，再另开终端运行 ./share-external.sh

set -e
PORT=5173

if ! curl -s -o /dev/null -w "" "http://127.0.0.1:${PORT}/" 2>/dev/null; then
  echo "❌ 前端未运行。请先在一个终端执行: ./start.sh"
  exit 1
fi

echo ">>> 正在创建外网访问隧道（端口 ${PORT}）..."
echo ""

if command -v ngrok >/dev/null 2>&1; then
  echo "使用 ngrok（推荐，稳定）"
  echo "把下面终端里显示的 Forwarding https://xxx.ngrok-free.app 发给客户"
  echo "按 Ctrl+C 可关闭隧道（不影响 ./start.sh 里的服务）"
  echo ""
  exec ngrok http "$PORT"
fi

if command -v cloudflared >/dev/null 2>&1; then
  echo "使用 Cloudflare Tunnel"
  echo "把生成的 https://xxx.trycloudflare.com 发给客户"
  echo ""
  exec cloudflared tunnel --url "http://127.0.0.1:${PORT}"
fi

echo "未检测到 ngrok / cloudflared，尝试 localtunnel（免安装，适合临时演示）..."
echo "首次可能稍慢，请等待..."
echo ""
cd "$(dirname "$0")/frontend"
npx --yes localtunnel --port "$PORT"
