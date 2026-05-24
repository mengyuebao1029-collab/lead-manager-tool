#!/bin/bash
set -e
ROOT="$(cd "$(dirname "$0")" && pwd)"

echo ">>> 安装后端依赖 (venv)..."
if [ ! -d "$ROOT/backend/.venv" ]; then
  python3 -m venv "$ROOT/backend/.venv"
fi
"$ROOT/backend/.venv/bin/pip" install -q -r "$ROOT/backend/requirements.txt"

echo ">>> 生成/校验 200 条模拟线索..."
"$ROOT/backend/.venv/bin/python" "$ROOT/backend/generate_leads.py"

echo ">>> 启动后端 API (端口 8000)..."
cd "$ROOT/backend"
"$ROOT/backend/.venv/bin/python" -m uvicorn main:app --host 0.0.0.0 --port 8000 &
BACKEND_PID=$!

echo ">>> 启动前端 (端口 5173)..."
cd "$ROOT/frontend"
if [ ! -d node_modules ]; then
  npm install
  npm install react-router-dom recharts
fi
npm run dev -- --host 0.0.0.0 &
FRONTEND_PID=$!

echo ""
echo "============================================"
echo "  Demo 已启动"
LAN_IP=$(ipconfig getifaddr en0 2>/dev/null || ipconfig getifaddr en1 2>/dev/null || echo "你的局域网IP")
echo "  本机:   http://127.0.0.1:5173"
echo "  局域网: http://${LAN_IP}:5173  （同事同 WiFi 用这个）"
echo "  API:  http://127.0.0.1:8000/docs"
echo "  按 Ctrl+C 停止"
echo "============================================"

trap "kill $BACKEND_PID $FRONTEND_PID 2>/dev/null; exit" INT TERM
wait
