# 基于 AI 的营销线索智能管理系统 MVP

科捷物流品牌市场部 Demo，覆盖 PRD V1.0 双页面核心能力。

## 快速启动

```bash
cd lead-mvp
chmod +x start.sh
./start.sh
```

浏览器打开：**http://127.0.0.1:5173**

## 外网客户访问（内网穿透）

外网用户**无法**直接打开你的 `127.0.0.1` 或 `192.168.x.x`，需要把本机 5173 端口映射到公网。

### 方式 A：ngrok（推荐，演示最稳）

1. 注册 https://ngrok.com 并安装：
   ```bash
   brew install ngrok
   ngrok config add-authtoken 你的token
   ```
2. **终端 1** 启动 Demo：`./start.sh`
3. **终端 2** 暴露外网：
   ```bash
   ./share-external.sh
   # 或: ngrok http 5173
   ```
4. 复制终端里的 **`https://xxxx.ngrok-free.app`** 发给客户（只需这一个链接）

### 方式 B：免安装 quick tunnel

```bash
./start.sh          # 终端 1
./share-external.sh # 终端 2（自动用 localtunnel）
```

把输出的 **`https://xxx.loca.lt`** 发给客户。首次打开可能要在页面输入本机 IP 确认（按提示操作）。

> 演示期间请保持 Mac 不睡眠、两个终端窗口不要关。

### 手动启动（两个终端）

**终端 1 - 后端**
```bash
cd lead-mvp/backend
python3 -m venv .venv
source .venv/bin/activate   # Windows: .venv\Scripts\activate
pip install -r requirements.txt
python generate_leads.py    # 首次或重置数据
uvicorn main:app --reload --port 8000
```

**终端 2 - 前端**
```bash
cd lead-mvp/frontend
npm install
npm install react-router-dom recharts
npm run dev
```

## Demo 功能清单

| PRD 模块 | 实现说明 |
|---------|---------|
| 数据看板 KPI | 总线索 / 有效商机 / 转化率圆环，管理员看全量 200 条 |
| 行业占比饼图 | 美妆/鞋服/消费电子/智能通讯/其他 |
| 业务部门柱状图 | 六大营销部门线索矩阵 |
| 2026 规划进度条 | 四大战役按渠道自动归类 |
| AI 情报站 | 行业新闻 + 一键生成破冰话术 + 复制 |
| AI 智能快录 | 粘贴非结构化文本 → 解析 → 写入线索池 |
| 线索智控池表格 | 14 列规范字段，200 条预置数据 |
| RBAC 隔离 | 右上角切换管理员/销售角色，销售千人千面 |
| Mock CRM | 「模拟CRM录入」秒级变绿，看板自动刷新 |

## 测试账号

| 角色 | 账号 ID | 说明 |
|-----|---------|------|
| 管理员 | `admin` | 可见全部 200 条，可指派线索 |
| 市场 BP | `bp_market` | 同管理员权限 |
| 销售 | `sales_01` ~ `sales_06` | 仅见本人录入或被指派线索 |

## 项目结构

```
lead-mvp/
├── backend/          # FastAPI + JSON 数据存储
├── frontend/         # React + Vite + Recharts
├── PRD-*.html        # PRD 文档
└── start.sh          # 一键启动脚本
```
