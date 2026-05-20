# Personal Workstation — 最终方案

## 当前进度

| Phase | 状态 | 说明 |
|-------|------|------|
| Phase 0: PA 本地搭建 | ✅ 完成 | Windows 本地 PA 开发环境运行中 |
| Phase 1: 基础框架 | ✅ 完成 | Electron + React + Vite + IPC 全部连通 |
| Phase 2: 邮件核心 | ✅ 完成 | IMAP 收发、SQLite 存储、冷数据归档、两阶段同步 |
| Phase 3: Wendy 集成 | ⏳ 待开始 | ACP 对话集成（当前为 stub） |
| Phase 4: PA 面板 | ✅ 完成 | 日程/愿望清单/银行卡面板（含日历视图） |
| Phase 5: 统一工作台 | ⏳ 待开始 | 跨服务搜索 + Wendy 插件 |
| Phase 6: 打磨分发 | ⏳ 待开始 | 安全加固 + 打包 |

---

## 架构总览（实际实现）

```
┌──────────────────────────────────────────────────────────────────────┐
│                   PERSONAL WORKSTATION (Electron)                    │
│                                                                      │
│  ┌────────────────────────────────────────────────────────────────┐  │
│  │                      MAIN PROCESS                              │  │
│  │                                                                │  │
│  │  MailService (Singleton, in-process)                           │  │
│  │  ├─ imapflow → IMAP 连接管理、IDLE 推送                         │  │
│  │  ├─ nodemailer → SMTP 发送                                     │  │
│  │  ├─ mailparser → MIME 解析 (simpleParser)                      │  │
│  │  ├─ better-sqlite3 → SQLite + FTS5 本地存储                    │  │
│  │  ├─ electron.safeStorage → 凭证加密                            │  │
│  │  └─ Two-phase sync: headers (blocking) → body (async bg)       │  │
│  │                                                                │  │
│  │  IPC Handlers                                                  │  │
│  │  ├─ mail-handlers.ts  → 邮件 IPC (账户/文件夹/消息/冷存储)      │  │
│  │  ├─ agent-handlers.ts → Wendy 对话 stub                        │  │
│  │  └─ pa-handlers.ts    → PA 数据代理 (日程/愿望/银行卡)          │  │
│  │                                                                │  │
│  │  ═══════════ contextBridge (preload.ts) ════════════════════════ │  │
│  │                                                                │  │
│  │  RENDERER (React 19 + Vite + Zustand 5 + Tailwind CSS 4)       │  │
│  │  ├─ 🔍 Search        (搜索面板)                                 │  │
│  │  ├─ 📧 Mail          (账户/文件夹/列表/详情/编写/冷数据)        │  │
│  │  ├─ 📅 Calendar      (月/周/日 日历视图)                        │  │
│  │  ├─ 📋 Schedule      (日程列表 + 详情)                          │  │
│  │  ├─ ⭐ Wishlist      (愿望清单)                                 │  │
│  │  ├─ 💳 Cards         (银行卡管理)                               │  │
│  │  ├─ 🤖 Agent Panel   (右下角浮动 Wendy 对话窗口)                │  │
│  │  └─ 📊 StatusBar     (全局状态栏: 邮件/PA/Wendy 服务状态)       │  │
│  └────────────────────────────────────────────────────────────────┘  │
│                                                                      │
│  ┌─────────────────────────────────────────────────────────────┐     │
│  │  开发环境 (Windows 本地)                                      │     │
│  │  ├─ PA 后端 (uvicorn, port 8090)                              │     │
│  │  └─ PA 数据 (SQLite pa.db)                                    │     │
│  └─────────────────────────────────────────────────────────────┘     │
│                                                                      │
│  ┌─────────────────────────────────────────────────────────────┐     │
│  │  生产环境 (Linux 远程)                                        │     │
│  │  ├─ pa.helix-peak.com   ← Cloudflare Tunnel → localhost:8090 │     │
│  │  └─ bridge.helix-peak.com ← Agent 间任务队列                  │     │
│  └─────────────────────────────────────────────────────────────┘     │
└──────────────────────────────────────────────────────────────────────┘
```

**与原始方案的关键差异：**
- ❌ 取消独立 Email Engine 子进程 → MailService 作为 main process 单例运行（简化复杂度）
- ✅ 邮件两阶段同步：第一阶段拉邮件头（阻塞），第二阶段异步拉正文（fire-and-forget）
- ✅ 全局 StatusBar 显示邮件/PA/Wendy 服务状态 + 同步进度
- ✅ Agent 作为右下角浮动面板（非独立 tab）
- ✅ 6 个顶层 Tab：Search / Mail / Calendar / Schedule / Wishlist / Cards

---

## 邮件引擎实现细节

### 邮箱支持
- QQ 邮箱实测通过（IMAP + SMTP）
- 多账户管理、文件夹同步、IDLE 推送
- 凭证通过 `electron.safeStorage` 加密存储

### 冷数据归档
- 按文件夹/粒度（monthly/daily）导出为 JSON 文件
- 本地冷查询、备份/恢复
- 冷冻后从热数据删除，保持本地数据库精简

### Phase 2 调试记录 (2026-05-20)
修复 7 个运行时 bug + 5 项功能增强，详见 [phase2-email-plan.md](./phase2-email-plan.md#phase-2g-调试与打磨2026-05-20)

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

### 邮件引擎
| 包 | 用途 |
|----|------|
| imapflow | IMAP 客户端（IDLE 推送） |
| nodemailer | SMTP 发送 |
| mailparser | MIME 解析 |
| better-sqlite3 | SQLite + FTS5 本地存储 |
| electron.safeStorage | 凭证加密 |

---

## 项目目录结构（实际）

```
C:\Users\OseasyVM\personal-workstation\
├── package.json
├── vite.config.ts
├── tsconfig*.json
├── electron-builder.yml
├── src/
│   ├── main/
│   │   ├── index.ts                    # Electron 入口 + ServiceManager
│   │   ├── services/
│   │   │   └── mail-service.ts         # MailService 单例 (900+ lines)
│   │   ├── ipc/
│   │   │   ├── mail-handlers.ts        # 邮件 IPC handlers
│   │   │   ├── agent-handlers.ts       # Wendy 对话 handlers (stub)
│   │   │   └── pa-handlers.ts          # 日程/愿望/银行卡操作
│   │   └── vault.ts                    # 邮件凭证加密存储
│   ├── renderer/
│   │   ├── index.html
│   │   ├── main.tsx
│   │   ├── App.tsx                     # 6 Tab + Sidebar + StatusBar + AgentPanel
│   │   ├── stores/
│   │   │   ├── mail-store.ts           # 邮件状态 + 冷数据管理
│   │   │   ├── agent-store.ts          # Wendy 对话状态 (stub)
│   │   │   ├── pa-store.ts             # 日程/愿望/银行卡
│   │   │   └── app-store.ts            # 全局状态 (tab, serviceStatus)
│   │   ├── components/
│   │   │   ├── layout/ (Sidebar, MainPanel, StatusBar)
│   │   │   ├── mail/ (MailPanel, MailAccountList, MailList, MailDetail, MailCompose, MailSyncIndicator, MailColdManager, MailColdView)
│   │   │   ├── agent/ (AgentPanel)
│   │   │   ├── calendar/ (CalendarPanel)
│   │   │   ├── schedule/ (SchedulePanel)
│   │   │   ├── wishlist/ (WishlistPanel)
│   │   │   ├── cards/ (CardPanel)
│   │   │   └── search/ (SearchPanel)
│   │   └── lib/ (ipc.ts, format.ts)
│   ├── preload/
│   │   └── index.ts                    # contextBridge API
│   └── shared/
│       ├── types.ts
│       └── ipc-channels.ts
└── docs/
    ├── overall-plan.md                  # 本文件
    └── phase2-email-plan.md             # 邮件引擎详细计划
```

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

---

## 与既有系统的关系

```
Personal Workstation (Electron on Windows)
  │
  ├── 本地: MailService (IMAP/SMTP/SQLite) ← 主进程内运行
  ├── 本地: Wendy (Hermes Agent) ← ACP stdio 对话 (待集成)
  │
  ├── 远程: pa.helix-peak.com ← HTTPS (日程/愿望/银行卡 CRUD)
  └── 远程: bridge.helix-peak.com ← HTTPS (与 Linda/Mike/Andy 通讯)
```

---

## 实施顺序（更新）

```
Phase 0: PA 本地搭建 ✅
  │
Phase 1: 基础框架 ✅
  │
  ├──► Phase 2: 邮件核心 ✅ (含 7 bug 修复 + 5 功能增强)
  │
  ├──► Phase 3: Wendy 集成 ⏳ (ACP 对话、工具调用、流式输出)
  │
  ├──► Phase 4: PA 面板 ✅ (含日历月/周/日视图)
  │
  └──► Phase 5: 统一工作台 ⏳ (跨服务搜索 + Wendy 插件 + 工作流)
         │
         └──► Phase 6: 打磨分发 ⏳ (安全加固 + electron-builder 打包)
```
