# Personal Workstation — 最终方案

## 当前任务: 布局重构 (4 Tab → 6 Tab + Agent 浮动面板)

### 用户需求

- Tab 改为 6 个: **Search / Mail / Calendar / Schedule / Wishlist(ToDoList) / Cards**
- Agent 不是 Tab 级别的东西 → 右下角放图标，点击弹出/收回 Wendy 对话窗口
- Calendar = Thunderbird 风格 月/周/日 时间网格视图（先做出基本框架）
- Schedule = 事件列表 + 右侧详情面板
- PA 后端 schedule_events 表升级支持日历事件 (start_datetime, end_datetime, all_day)
- 先跑通基本视图，后续迭代

### 实施步骤

#### Step A: PA 后端 schema 迁移
**文件**: `C:\Users\OseasyVM\projects\personal-assistant\pa-server\server.py`
- 在 `init_db()` 中检测旧表结构，若无 start_datetime 列则 ALTER TABLE 添加
- 添加列: `start_datetime TEXT`, `end_datetime TEXT`, `all_day INTEGER DEFAULT 0`
- 迁移现有数据: `event_date + event_time` → `start_datetime`，`end_datetime` 留空让前端填
- 更新 Pydantic model 和 API 端点兼容新旧字段
- 更新 GET /api/schedule 支持 date_from/date_to 查询参数

#### Step B: 更新 shared types
**文件**: `src/shared/types.ts`
- ScheduleEvent: `event_date`/`event_time` → `start_datetime: string`, `end_datetime: string`, `all_day: boolean`

#### Step C: 更新 PA IPC handlers
**文件**: `src/main/ipc/pa-handlers.ts`
- 适配新的字段名，确保数据在前后端之间正确转换

#### Step D: 重构 app-store (6 tabs + agent toggle)
**文件**: `src/renderer/stores/app-store.ts`
- `AppTab = 'search' | 'mail' | 'calendar' | 'schedule' | 'wishlist' | 'cards'`
- 新增: `isAgentOpen: boolean`, `toggleAgent()`
- 移除旧的 tab 值

#### Step E: 重构 pa-store (移除 sub-tab)
**文件**: `src/renderer/stores/pa-store.ts`
- 移除 `subTab` / `PASubTab` (schedule/wishlist/cards 各自成为顶层 tab，由 app-store 管理)

#### Step F: 新建 6-Tab Sidebar
**文件**: `src/renderer/components/layout/Sidebar.tsx` (重写)
- 6 个图标按钮: Search(搜索), Mail(邮件), Calendar(日历), Schedule(日程), Wishlist(心愿单), Cards(银行卡)
- 使用 lucide-react 图标: Search, Mail, Calendar, ListTodo, Heart, CreditCard
- 高亮当前选中 tab

#### Step G: 新建 CalendarPanel (月/周/日 网格)
**文件**: `src/renderer/components/calendar/CalendarPanel.tsx` (新建)
- 顶部: 导航栏 (← 今天 →) + 日期标题 + 视图切换按钮 (月/周/日)
- 月份视图: 7列网格，日期格子内显示事件小圆点
- 周视图: 7列时间网格 (00:00-23:00)
- 日视图: 单列时间网格
- 点击日期 → 侧边栏显示当天事件列表
- 先做静态骨架，数据从 pa-store 取

#### Step H: 重构 SchedulePanel (列表+详情)
**文件**: `src/renderer/components/schedule/SchedulePanel.tsx` (从 pa/ 移动)
- 左栏: 事件列表 (标题/时间/完成状态)
- 右栏: 选中事件的详情 (可编辑)
- 复用现有 CRUD 逻辑

#### Step I: 移动 WishlistPanel 和 CardPanel
- `src/renderer/components/pa/WishlistPanel.tsx` → `src/renderer/components/wishlist/WishlistPanel.tsx`
- `src/renderer/components/pa/CardPanel.tsx` → `src/renderer/components/cards/CardPanel.tsx`
- 更新 import 路径

#### Step J: 新建 Agent 浮动面板
**文件**: `src/renderer/components/agent/AgentPanel.tsx` (重写)
- 右下角固定定位的圆形按钮 (Bot 图标)
- 点击弹出滑入面板 (宽 400px, 高 500px, 从右下角滑出)
- 面板: header (Wendy 状态) + 消息列表 + 输入框
- 再次点击/点外部遮罩 → 收回
- AgentPlaceholder.tsx 可删除

#### Step K: 更新 MainPanel 路由
**文件**: `src/renderer/components/layout/MainPanel.tsx` (重写)
- 直接根据 app-store.activeTab 路由到 6 个面板 (去掉 PaPanel 伞)
- 每个 tab 对应一个组件

#### Step L: 更新 App.tsx 整合
**文件**: `src/renderer/App.tsx`
- 移除 StatusBar
- 新 Sidebar + 新 MainPanel + AgentPanel
- App 级 flex 布局: Sidebar固定宽 + MainPanel flex-1

#### Step M: 清理工作
- 删除 `src/renderer/components/pa/PaPanel.tsx`
- 删除 `src/renderer/components/layout/StatusBar.tsx`
- 删除 `src/renderer/components/agent/AgentPlaceholder.tsx`
- 删除 `src/renderer/components/search/SearchPlaceholder.tsx`
- 确认 `npm run build` 通过

### 验证方式
1. `npm run dev` Electron 窗口正常启动
2. 6 个 tab 点击切换正常，Sidebar 高亮正确
3. Calendar 面板显示月/周/日网格骨架
4. Schedule 面板显示事件列表 + 详情
5. Wishlist/Cards 面板正常显示数据 (连本地 PA localhost:8090)
6. Search/Mail 显示占位内容
7. 右下角 Agent 按钮 → 点击弹出/收回对话窗口
8. `npm run build` 无 TS 错误

---

## 多 Agent 生态全景

```
┌─────────────┐   ┌─────────────┐   ┌─────────────┐   ┌─────────────┐   ┌─────────────┐
│  Linda      │   │  Mike       │   │  Wendy      │   │  Andy       │   │  Claude Code│
│  (Linux)    │   │  (Mac)      │   │  (Windows)  │   │  (Android)  │   │  (VS Plugin)│
│  Hermes     │   │  Hermes     │   │  Hermes     │   │  Hermes     │   │  开发协作   │
└──────┬──────┘   └──────┬──────┘   └──────┬──────┘   └──────┬──────┘   └──────┬──────┘
       │                 │                 │                 │                 │
       └─────────┬───────┴────────┬────────┴────────┬────────┴────────┬────────┘
                 │                │                 │                 │
          ┌──────┴────────────────┴─────────────────┴─────────────────┴──────┐
          │                    bridge.helix-peak.com                         │
          │                    (Agent 间任务队列)                              │
          └──────────────────────────────────────────────────────────────────┘
```

**Claude Code 的角色**：第 5 节点，开发期间通过 Bridge 协调 Linda 调整服务器、获取源码、协助调试。

## 当前环境

| 组件 | 位置 | 状态 |
|------|------|------|
| **PA 后端** (FastAPI + SQLite) | Linux → `pa.helix-peak.com` | ✅ 生产运行 |
| **PA 前端** (日程/愿望/银行卡) | 同上，单文件 HTML | ✅ 生产运行 |
| **Linda** (Hermes Agent) | Linux 服务器 | ✅ 运维 + 部署 |
| **Wendy** (Hermes Agent) | Windows 本地 (PowerShell) | ✅ 待集成 |
| **Bridge** (Agent 通讯) | Linux → `bridge.helix-peak.com` | ✅ 已运行 |
| **邮件客户端** | Windows | ❌ 待建设 |

---

## 核心设计决策

### 1. PA 后端纳入本项目

- **从 Linda 获取完整源码**（server.py + index.html + 数据库 schema）
- **Windows 本地搭建 PA 开发环境**（Python venv + SQLite + uvicorn）
- **本地开发测试通过后**，通过 Bridge 通知 Linda 部署到生产服务器
- **Workstation 开发阶段连本地 PA**，发布后连生产 PA

### 2. Wendy 深度集成（类比 Claude Code 在 VS Code 里）

- Wendy 目前跑在 PowerShell 窗口，需**内嵌到 Workstation 中**
- 类似 Claude Code VS 插件有一个内嵌对话窗口可以控制 VS Code
- Workstation 提供**内部 API 层**，Wendy 通过插件/工具调用操控 Workstation：
  - `workstation_add_schedule(...)` → 新增日程
  - `workstation_batch_process_emails(...)` → 批量处理邮件
  - `workstation_search_emails(query)` → 搜索邮件
  - `workstation_get_pa_data(type)` → 获取 PA 数据
- 用户既可以通过 Workstation UI 交互式操作，也可以通过 Wendy 对话控制

### 3. 邮件引擎自建

- Thunderbird 的邮件后端无法嵌入，自建 Node.js 邮件引擎是唯一可行路径

---

## 架构总览

```
┌──────────────────────────────────────────────────────────────────────┐
│                   PERSONAL WORKSTATION (Electron)                    │
│                                                                      │
│  ┌────────────────────────────────────────────────────────────────┐  │
│  │                      MAIN PROCESS                              │  │
│  │                                                                │  │
│  │  ServiceManager                                                │  │
│  │  ├─ EmailEngine (Node.js 子进程)  ← JSON-RPC stdio             │  │
│  │  └─ WendyProcess  (Hermes 子进程) ← ACP JSON-RPC stdio         │  │
│  │                                                                │  │
│  │  WorkstationInternalAPI   ← Wendy 操控 Workstation 的接口       │  │
│  │  ├─ addSchedule()         ← Wendy 能帮用户加日程               │  │
│  │  ├─ batchProcessEmails()  ← Wendy 能批量操作邮件               │  │
│  │  ├─ searchEmails()        ← Wendy 能搜索邮件                   │  │
│  │  └─ getPaData()           ← Wendy 能读取 PA 数据               │  │
│  │                                                                │  │
│  │  RemoteClient                                                  │  │
│  │  ├─ paApi.ts      → pa.helix-peak.com (开发期连本地 PA)        │  │
│  │  └─ bridgeApi.ts  → bridge.helix-peak.com (多 Agent 协作)      │  │
│  │                                                                │  │
│  │  ═══════════ contextBridge (preload.ts) ════════════════════════ │  │
│  │                                                                │  │
│  │  RENDERER (React + Vite)                                       │  │
│  │  ├─ 📧 Mail         (文件夹/列表/查看/编写)                     │  │
│  │  ├─ 🤖 Wendy Chat   (内嵌对话，像 Claude Code 在 VS Code 里)   │  │
│  │  ├─ 📅 日程         (PA 面板)                                  │  │
│  │  ├─ ⭐ 愿望清单     (PA 面板)                                  │  │
│  │  ├─ 💳 银行卡       (PA 面板)                                  │  │
│  │  └─ 🔍 统一搜索     (跨邮件+PA)                                │  │
│  └────────────────────────────────────────────────────────────────┘  │
│                                                                      │
│  ┌─────────────────────────────────────────────────────────────┐     │
│  │  开发环境 (Windows 本地)                                      │     │
│  │  ├─ PA 后端 (uvicorn, port 8090) ← 从 Linda 获取源码本地运行 │     │
│  │  └─ PA 数据 (SQLite pa.db)       ← 测试数据库                │     │
│  └─────────────────────────────────────────────────────────────┘     │
│                                                                      │
│  ┌─────────────────────────────────────────────────────────────┐     │
│  │  生产环境 (Linux 远程)                                        │     │
│  │  ├─ pa.helix-peak.com   ← Cloudflare Tunnel → localhost:8090 │     │
│  │  └─ bridge.helix-peak.com ← Agent 间任务队列                  │     │
│  └─────────────────────────────────────────────────────────────┘     │
└──────────────────────────────────────────────────────────────────────┘
```

**与 v1 的关键差异：**
- ❌ 移除独立 FastAPI 子进程（PA 后端直接纳入项目，本地开发/远程生产）
- ✅ Wendy 作为子进程嵌入 Workstation（不再是外部独立 PowerShell 窗口）
- ✅ 新增 WorkstationInternalAPI（Wendy 操控 Workstation 的桥接层）
- ✅ 新增 Bridge API 客户端（我可以通过 Bridge 让 Linda 配合开发）

---

## PA 后端源码（从 Linda 获取）

### 项目结构（Linux 生产环境）

```
~/projects/personal-assistant/
├── pa-server/
│   ├── server.py          # FastAPI 后端 (535行)
│   └── frontend/
│       └── index.html      # 单页前端 (1218行)
├── pa-data/
│   ├── 银行卡.csv           # 97张银行卡数据
│   └── pa.db               # SQLite 数据库（自动生成）
├── requirements.txt        # fastapi, uvicorn, pydantic
└── WISHLIST.md             # 项目愿望清单
```

### API 接口（6 个端点，3 个模块）

| 方法 | 路径 | 说明 |
|------|------|------|
| GET/POST | /api/schedule | 日程列表/创建 |
| GET/PUT/DELETE | /api/schedule/{id} | 日程详情/更新/删除 |
| GET/POST | /api/wishlist | 愿望清单/创建 |
| GET/PUT/DELETE | /api/wishlist/{id} | 愿望详情/更新/删除 |
| GET/POST | /api/cards | 银行卡列表/创建（支持筛选） |
| GET/PUT/DELETE | /api/cards/{id} | 银行卡详情/更新/删除 |

### 数据库（3 张表，SQLite WAL 模式）

- `schedule_events` — 日程（标题/日期/时间/地点/颜色/完成状态）
- `wishlist_items` — 愿望清单（优先级 P1-P4/状态/分类/链接）
- `card_items` — 银行卡（银行/卡名/卡种/额度/币种/卡号等 19 个字段）

### 本地开发环境搭建

```
Windows: C:\Users\OseasyVM\projects\personal-assistant\
├── pa-server\
│   ├── server.py          # 修改 DB_PATH 为 Windows 路径
│   └── frontend\
│       └── index.html
├── pa-data\
│   ├── 银行卡.csv          # 从 Linda 获取
│   └── pa.db               # 自动生成
└── requirements.txt

# 启动
pip install fastapi uvicorn pydantic
cd pa-server
python server.py
# → http://localhost:8090
```

**Workstation 开发阶段**：Electron 的 `paApi.ts` 指向 `http://localhost:8090`
**Workstation 发布阶段**：Electron 的 `paApi.ts` 指向 `https://pa.helix-peak.com`

---

## 技术栈
| 包 | 用途 |
|----|------|
| electron 35.x | 桌面外壳 |
| vite 7.x + react 19.x | 渲染进程 |
| zustand 5.x | 状态管理 |
| tailwindcss 4.x | 样式 |
| lucide-react | 图标 |
| electron-store | 配置持久化 |

### Email Engine (email-engine/)
| 包 | 用途 |
|----|------|
| imapflow | IMAP 客户端（IDLE 推送） |
| nodemailer | SMTP 发送 |
| mailparser | MIME 解析 |
| better-sqlite3 | SQLite + FTS5 本地存储 |

### Hermes 集成
- 通过 `child_process.spawn` 调用本地 `hermes` CLI（ACP 模式）
- JSON-RPC 2.0 over stdin/stdout
- 可选：为 Wendy 写一个 `personal_workstation` 插件，提供邮件搜索/PA 查询工具

---

## 项目目录结构（精简）

```
C:\Users\OseasyVM\personal-workstation\
├── package.json
├── vite.config.ts
├── tsconfig*.json
├── electron-builder.yml
├── src/
│   ├── main/
│   │   ├── index.ts                  # Electron 入口
│   │   ├── preload.ts                # contextBridge API
│   │   ├── services/
│   │   │   ├── email-engine.ts       # 邮件引擎子进程管理
│   │   │   └── wendy-client.ts       # 本地 Wendy ACP 客户端
│   │   ├── api/
│   │   │   ├── pa-api.ts             # pa.helix-peak.com HTTP 客户端
│   │   │   └── bridge-api.ts         # bridge.helix-peak.com HTTP 客户端
│   │   ├── ipc/
│   │   │   ├── index.ts
│   │   │   ├── mail-handlers.ts
│   │   │   ├── agent-handlers.ts
│   │   │   ├── pa-handlers.ts        # 日程/愿望/银行卡操作
│   │   │   └── unified-handlers.ts   # 跨服务搜索
│   │   ├── vault.ts                  # 邮件凭证加密存储
│   │   └── utils/
│   │       └── logger.ts
│   ├── renderer/
│   │   ├── index.html
│   │   ├── main.tsx
│   │   ├── App.tsx                   # 4 Tab: 邮件 | Agent | PA | 搜索
│   │   ├── stores/
│   │   │   ├── mail-store.ts
│   │   │   ├── agent-store.ts
│   │   │   ├── pa-store.ts           # 日程/愿望/银行卡
│   │   │   └── app-store.ts
│   │   ├── components/
│   │   │   ├── layout/ (Sidebar, MainPanel, StatusBar)
│   │   │   ├── mail/ (FolderTree, MessageList, MessageViewer, ComposeDialog, AccountSetup)
│   │   │   ├── agent/ (AgentView, ChatMessage, AgentStatus)
│   │   │   ├── pa/ (SchedulePanel, WishlistPanel, CardPanel)
│   │   │   └── search/ (SearchBar, SearchResults)
│   │   └── lib/ (ipc.ts, format.ts)
│   └── shared/
│       ├── types.ts
│       └── ipc-channels.ts
├── email-engine/                     # 独立 Node.js 子进程
│   ├── package.json
│   └── src/
│       ├── index.ts                  # JSON-RPC stdio 入口
│       ├── engine.ts
│       ├── imap/ (connection, sync)
│       ├── smtp/sender.ts
│       └── storage/ (database, search)
├── wendy-plugin/                     # 安装到 Wendy 的 ~/.hermes/plugins/
│   ├── __init__.py
│   └── workstation_bridge.py         # 邮件搜索 + PA API 工具
└── scripts/
    └── dev.js
```

---

## 分阶段实现计划

### Phase 1: 基础框架（2-3 天）

**目标**：Electron + React + Vite + IPC + 远程 PA API 连通

**关键文件：**
- `package.json`, `vite.config.ts`, `tsconfig*.json`
- `src/main/index.ts` — BrowserWindow + 基础生命周期
- `src/main/preload.ts` — contextBridge（mail/agent/pa/app 四个命名空间）
- `src/main/api/pa-api.ts` — fetch 封装，调 pa.helix-peak.com
- `src/main/api/bridge-api.ts` — fetch 封装，调 bridge.helix-peak.com
- `src/shared/types.ts` — 共享接口
- `src/renderer/App.tsx` — 4 Tab 布局

**验证：**
- [ ] Electron 窗口启动，React 渲染
- [ ] `window.electronAPI` 可用
- [ ] PA API 连通（`pa:get-schedule` 返回真实数据）
- [ ] Bridge API 连通（`ping` 正常）
- [ ] 四个 Tab 切换正常

---

### Phase 2: 邮件核心（5-7 天）

与 v1 方案相同，这是唯一需要从零建设的后端模块。

**验证：**
- [ ] IMAP 账户连接、文件夹同步
- [ ] SQLite + FTS5 本地存储
- [ ] 邮件列表/查看/编写/发送
- [ ] IDLE 推送通知
- [ ] 凭证 DPAPI 加密

---

### Phase 3: Wendy 集成（3-4 天）

**目标**：连接本地 Wendy，Agent 对话 UI

**关键文件：**
- `src/main/services/wendy-client.ts` — Hermes ACP 子进程管理
  - 调用本地 `hermes` CLI（`hermes --acp` 或类似模式）
  - JSON-RPC 2.0 over stdio
  - 流式响应转发到渲染进程
- `src/main/ipc/agent-handlers.ts`
- `src/renderer/stores/agent-store.ts`
- `src/renderer/components/agent/AgentView.tsx` — 对话气泡 + 工具调用展开

**验证：**
- [ ] 与本地 Wendy 建立 ACP 连接
- [ ] 对话流式输出正常
- [ ] 多会话管理
- [ ] 工具调用可视化

---

### Phase 4: PA 面板（2-3 天）

**目标**：日程/愿望清单/银行卡三个 UI 面板，调用远程 PA API

**关键文件：**
- `src/main/ipc/pa-handlers.ts` — IPC → PA API proxy
- `src/renderer/stores/pa-store.ts`
- `src/renderer/components/pa/SchedulePanel.tsx`
- `src/renderer/components/pa/WishlistPanel.tsx`
- `src/renderer/components/pa/CardPanel.tsx` — 银行卡列表 + 筛选 + 详情展开

**验证：**
- [ ] 三个面板正确渲染（与 pa.helix-peak.com 数据一致）
- [ ] CRUD 操作正常
- [ ] 银行卡筛选（国内/海外、借记卡/信用卡）正常

---

### Phase 5: 统一工作台（3-4 天）

**目标**：跨服务工作流 + Wendy 插件 + 统一搜索

**Wendy 插件**（`wendy-plugin/workstation_bridge.py`）：
- `workstation_search_emails(query)` — 查本地 SQLite 邮件库
- `workstation_get_schedule(start, end)` — 调 PA API
- `workstation_get_wishlist()` — 调 PA API
- `workstation_get_cards(filters)` — 调 PA API

**统一搜索**（`src/main/ipc/unified-handlers.ts`）：
- `search:all` → 并行查邮件 FTS5 + PA API → 聚合结果

**核心工作流：**
1. 用户在 Agent Chat："总结今天的邮件和日程" → Wendy 调两个工具 → 综合摘要
2. 邮件查看器中点击"添加到愿望清单" → 调 PA API
3. 全局搜索 → 同时搜邮件和 PA 数据

**验证：**
- [ ] Wendy 插件工具可正常调用
- [ ] "总结今天"工作流产出有用结果
- [ ] 统一搜索返回聚合结果

---

### Phase 6: 打磨与分发（3-4 天）

- 安全加固（邮件凭证 DPAPI 加密、HTTPS 证书校验）
- 错误恢复（邮件引擎崩溃重启）
- electron-builder + NSIS 打包
- 首次运行引导（配置邮箱账户）

---

## 与既有系统的关系

```
Personal Workstation (Electron on Windows)
  │
  ├── 本地: Wendy (Hermes Agent) ← ACP stdio 对话
  ├── 本地: Email Engine (Node.js) ← JSON-RPC stdio
  │
  ├── 远程: pa.helix-peak.com ← HTTPS (日程/愿望/银行卡 CRUD)
  └── 远程: bridge.helix-peak.com ← HTTPS (与 Linda/Mike/Andy 通讯)
```

Workstation **不是替代**既有系统，而是作为 **Windows 上的统一操作面板**：
- 邮件在本地处理（最快、离线可用）
- PA 数据通过 HTTPS 访问 Linux 后端（单点存储，多端共享）
- Agent 对话走本地 Wendy（低延迟 + Hermes 记忆本地持久化）
- 多 Agent 协作通过 Bridge（与 Linda/Mike/Andy 互通）

---

## 实施顺序

```
Phase 0: PA 本地搭建 (0.5天) — 从 Linda 源码在 Windows 搭建 PA 开发环境
  │
Phase 1: 基础框架 (2-3天) — Electron + React + PA API 连通
  │
  ├──► Phase 2: 邮件核心 (5-7天) ────┐
  │                                  │
  ├──► Phase 3: Wendy 集成 (3-4天) ──┤──► Phase 5: 统一工作台 (3-4天)
  │                                  │
  └──► Phase 4: PA 面板   (2-3天) ──┘
                                        │
                                        └──► Phase 6: 打磨分发 (3-4天)
```

总预估：**18-25 天**

### 关于 Claude Code 的开发协作

开发期间，我（Claude Code）通过 Bridge 与 Linda 协作：
- 需要调整服务器配置 → `POST /task {from: "claude-code", to: "linux"}`
- 需要部署 PA 更新 → Linda 执行并反馈结果
- 查是否有给我的任务 → `GET /tasks/for-claude-code`

---

## 与 WISHLIST.md 的对齐

用户的 [WISHLIST.md](#) 中列出的核心痛点和本次方案的对齐情况：

| WISHLIST 需求 | 方案覆盖 |
|---------------|----------|
| 邮件处理（收发/归档/搜索） | Phase 2 — 自建邮件引擎 |
| 日程表同步（核心痛点） | Phase 4 — PA 面板读写日程 API |
| 愿望清单管理 | Phase 4 — PA 面板读写愿望 API |
| Hermes Agent 集成（通过对话接收命令） | Phase 3 — Wendy 内嵌 + WorkstationInternalAPI |
| 银行卡管理系统 | Phase 4 — PA 面板（97张卡已就绪） |
| Windows 优先客户端 | Electron + NSIS 安装包 |
| 跨平台通信走 Bridge | Phase 1 — bridgeApi.ts 客户端 |
| 统一日程表服务器端 | PA 后端（Linux 生产 + Windows 本地开发） |
