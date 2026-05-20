# Phase 2：邮件系统实现计划

## 概述

为 HelixPeak 个人工作站实现完整的邮件系统。基于现有 Electron + React + TypeScript 架构，沿用已有的 IPC handler、preload API、Zustand store 和组件布局模式。

**邮件引擎**在主进程中运行（非独立子进程），使用 `imapflow`、`nodemailer`、`mailparser`。本地存储使用 `better-sqlite3`，采用两层存储模型：
- **热数据**：从服务器同步的活跃邮件，与服务器保持一致，存入主 SQLite
- **冷数据**：一次性全量下载后只读存储，永不重复拉取，不与服务器同步
- **冷数据文件化管理**：冷数据按 **年 / 季度 / 月** 拆分为独立 SQLite 文件存储，可单独备份、删除、迁移

---

## 新增 npm 依赖

```
npm install imapflow nodemailer mailparser better-sqlite3
npm install -D @types/better-sqlite3
```

---

## Phase 2A：基础设施（数据库 + MailService 骨架）

### 目标
安装依赖、创建 SQLite 表结构、搭建 `MailService` 类的骨架。

### 新建文件

#### `src/main/services/mail-service.ts` — 核心邮件管理类

**模式**：模块级单例，由 `registerMailHandlers()` 通过 getter 消费，类似 `paFetch` / `bridgeFetch` 的模块级辅助函数模式。

**主 SQLite（热数据库）表结构**（在构造函数中通过 `initDatabase()` 创建）：

| 表名 | 用途 |
|------|------|
| `accounts` | 邮件账户配置（密码/Token 用 Electron safeStorage 加密） |
| `folders` | 每个账户的 IMAP 文件夹 |
| `messages` | 热数据 — 当前服务器上的邮件缓存 |
| `account_sync_state` | 每个账户/文件夹的最后同步 UID 和 UIDVALIDITY |
| `cold_files` | 冷数据文件注册表（文件名、时间范围、邮件数量、大小、路径） |
| `account_fetch_state` | 冷数据下载进度（每个账户/文件夹已获取的最大 UID） |

**冷数据文件**（独立的 SQLite 文件，每个文件对应一个时间段）：

存储路径：`{userData}/cold-store/{accountId}/{year}_{quarter}.db`
例如：`cold-store/acc-001/2025_Q1.db`、`cold-store/acc-001/2024_Q4.db`

每个冷数据文件内仅一张表：
```sql
CREATE TABLE messages (
  id TEXT PRIMARY KEY,
  messageId TEXT UNIQUE,
  subject TEXT, fromName TEXT, fromAddr TEXT,
  toList TEXT, ccList TEXT, date TEXT, size INTEGER,
  flags TEXT, textBody TEXT, htmlBody TEXT,
  hasAttachments INTEGER, headers TEXT,
  downloadedAt TEXT
);
CREATE INDEX idx_cold_date ON messages(date);
CREATE INDEX idx_cold_subject ON messages(subject);
```

**拆分粒度**：用户可选择 按月 / 按季度 / 按年。导入时邮件按日期自动路由到对应文件。

**MailService 类方法：**

| 方法 | 说明 |
|------|------|
| `addAccount(config)` | 添加账户（加密存储密钥），测试 IMAP 连接 |
| `removeAccount(accountId)` | 删除账户及所有关联数据 |
| `listAccounts()` | 列出所有账户（不含密钥） |
| `getImapClient(accountId)` | 按需创建/复用 ImapFlow 连接 |
| `syncAccount(accountId, onProgress)` | 全量同步：连接 → 列举文件夹 → 逐个同步 |
| `syncFolder(accountId, folderPath, onProgress)` | 增量同步单个文件夹（从 lastUID 开始） |
| `listMessages(accountId, folderId, query)` | 分页查询本地热数据 |
| `getMessage(accountId, messageId)` | 获取单封邮件全文 |
| `sendMessage(options)` | 通过 nodemailer 发送 |
| `archiveMessages(accountId, ids[])` | 归档（标记 + 可选 IMAP MOVE） |
| `deleteMessages(accountId, ids[])` | 删除（标记 + 可选 IMAP EXPUNGE） |
| `markRead(accountId, ids[], isRead)` | 标记已读/未读 |
| `coldIngest(accountId, folderPath, granularity, onProgress)` | 下载全量历史邮件到冷数据文件（按日期自动分文件） |
| `coldQuery(accountId, filters)` | 搜索冷数据（自动跨文件查询） |
| `coldCount(accountId)` | 返回冷数据统计（汇总所有冷数据文件） |
| `coldFileList(accountId)` | 列出账号的所有冷数据文件（路径、时间范围、邮件数、大小） |
| `coldFileDelete(accountId, fileName)` | 删除指定冷数据文件 |
| `coldFileBackup(accountId, fileName, targetPath)` | 拷贝冷数据文件到备份目录 |
| `coldFileRestore(accountId, filePath)` | 注册一个外部冷数据文件（用于恢复备份） |
| `coldFileStats(filePath)` | 读取单个冷数据文件的统计信息 |
| `searchMessages(query, accountIds[])` | 跨热+冷全文搜索 |
| `getStats(accountId?)` | 邮件统计（总数、未读、冷数据量） |
| `getFolders(accountId)` | 查询文件夹列表 |

**关键实现细节：**
- `better-sqlite3` 同步 API（在主进程中安全使用）
- ImapFlow 连接池：`Map<accountId, ImapFlow>`，按需初始化
- 后台同步使用 `setImmediate()` + 分批处理（每批 100 封）
- 冷数据读一次保证：插入前检查目标冷数据文件中的 `messageId` UNIQUE 约束，已有则跳过
- 冷数据文件按时间自动路由：导入邮件时解析 `date` 字段，按用户选择的粒度（年/季度/月）打开或创建对应文件
- 文件路径：`{userData}/cold-store/{accountId}/{year}_{Q1|Q2|Q3|Q4}.db`（季度模式）或 `{year}_{month}.db`（月模式）或 `{year}.db`（年模式）
- 冷数据文件列表信息写入主 SQLite 的 `cold_files` 表，方便管理
- 备份直接拷贝文件，恢复只需将文件放回路径或通过接口注册
- 密钥加密：`electron.safeStorage.encryptString()` / `decryptString()`

### 修改文件

#### `src/shared/types.ts` — 在文件末尾追加新类型

新增类型：
- `MailSyncProgress` — 同步进度（accountId, folderPath, phase, current, total）
- `MailAccountConfig` — 添加账户时的输入配置
- `MailQuery` — 邮件列表查询过滤（folderId, search, unreadOnly, limit, offset, sortBy, sortOrder）
- `ColdStoreFile` — 冷数据文件信息（fileName, accountId, year, quarter/month, startDate, endDate, messageCount, totalSize, path, createdAt）
- `ColdStoreGranularity` — 拆分粒度：`'year' | 'quarter' | 'month'`
- `ColdStoreStats` — 冷数据统计（汇总所有文件）
- `MailStats` — 总体统计
- `MailSearchResult` — 搜索结果
- `AgentMailTool` 和 `MailToolName` — Agent 工具定义

#### `src/shared/ipc-channels.ts` — 在 `MAIL_NEW_MESSAGE` 后追加

新增通道常量：
```
MAIL_REMOVE_ACCOUNT, MAIL_SYNC_ACCOUNT, MAIL_ARCHIVE_MESSAGES,
MAIL_DELETE_MESSAGES, MAIL_MARK_READ, MAIL_SYNC_PROGRESS,
MAIL_NEW_MAIL, MAIL_COLD_STORE, MAIL_COLD_QUERY,
MAIL_COLD_COUNT, MAIL_COLD_FILE_LIST, MAIL_COLD_FILE_DELETE,
MAIL_COLD_FILE_BACKUP, MAIL_COLD_FILE_RESTORE, MAIL_COLD_FILE_STATS,
MAIL_GET_STATS, MAIL_SEARCH
```

### 验证
- [x] `npm install` 无报错
- [x] `npm run build` 通过，MailService 类编译无类型错误
- [x] 首次实例化时 SQLite 文件出现在 `app.getPath('userData')` 下
- [x] 所有表和索引正确创建

---

## Phase 2B：IPC 通信层

### 目标
将 MailService 接入 IPC、更新 preload API、创建 Zustand store。

### 新建文件

#### `src/main/ipc/mail-handlers.ts`

完全遵循 `pa-handlers.ts` 的模式。导出 `initMailService()` 和 `registerMailHandlers()`。

```
initMailService(dbPath) → 创建 MailService 实例
registerMailHandlers() → 为每个 IPC 通道注册 ipcMain.handle()
  - add-account, remove-account, list-accounts
  - list-folders
  - list-messages, get-message
  - sync-account（通过 webContents.send 推送进度）
  - send
  - archive-messages, delete-messages, mark-read
  - cold-store（同样推送进度）, cold-query, cold-count
  - get-stats, search
```

#### `src/renderer/stores/mail-store.ts`

遵循 `pa-store.ts` 的模式。Zustand store，包含 loading/error 状态。

状态字段：
- `accounts`, `folders`（按 accountId 分组）, `messages`, `totalMessages`
- `selectedMessage`, `selectedAccountId`, `selectedFolderId`
- `syncProgress`, `mailStats`, `coldStats`
- `loading`, `syncing: Set<string>`, `error`

操作方法（每个都遵循 `set({ loading/error }) → try/catch → set({ result })` 模式）：
- `fetchAccounts`, `addAccount`, `removeAccount`
- `fetchFolders`, `fetchMessages`, `selectMessage`
- `syncAccount`（带进度监听）, `sendMessage`
- `archiveMessages`, `deleteMessages`, `markRead`
- `coldStore`, `coldSearch`
- `searchMail`, `selectAccount`, `selectFolder`
- `initPushListeners` / `destroyPushListeners`

### 修改文件

#### `src/main/index.ts`
- import `{ registerMailHandlers, initMailService }` 
- 在 `registerIpcHandlers()` 中：`initMailService(dbPath)` + `registerMailHandlers()`
- `APP_SERVICE_STATUS` 中将 email 状态改为 `'running'`

#### `src/preload/index.ts` 和 `src/main/preload.ts`（两者同步更新）

在 `api` 对象中新增 Mail 分类的方法：
- `addMailAccount`, `removeMailAccount`, `listMailAccounts`
- `listMailFolders`, `listMailMessages`, `getMailMessage`
- `syncMailAccount`, `sendMail`
- `archiveMailMessages`, `deleteMailMessages`, `markMailRead`
- `coldStoreMail`, `coldQueryMail`, `coldCountMail`
- `getMailStats`, `searchMail`
- `onMailSyncProgress`（push 事件，返回 cleanup 函数）
- `onNewMail`（push 事件，返回 cleanup 函数）

### 验证
- [x] `npm run build` 通过
- [x] IPC 通道常量与 handler ——对应
- [x] preload API 方法与 handler ——对应
- [x] Zustand store 编译通过，方法签名类型正确

---

## Phase 2C：核心 UI 组件

### 目标
替换 `MailPlaceholder` 为功能完整的三栏邮件面板。

### 新建 / 修改的组件

#### `src/renderer/components/mail/MailPanel.tsx`（新建）

主容器组件。三栏布局：
- **左栏**（200px）：账户列表 + 文件夹树
- **中栏**（400px）：邮件列表（可勾选、可排序）
- **右栏**（flex-1）：邮件详情

加载时自动调用 `fetchAccounts()`。如果账户为空则展示 `MailAccountSetup`。

#### `src/renderer/components/mail/MailAccountSetup.tsx`（新建）

添加账户对话框：
- 表单字段：名称、邮箱、IMAP 服务器、端口、SMTP 服务器、端口、TLS 开关
- 认证方式：密码 / OAuth2 选择
- 提交后自动测试连接

#### `src/renderer/components/mail/MailAccountList.tsx`（新建）

左侧账户导航：
- 账户列表（显示名称 + 未读数徽标）
- 每个账户下列出文件夹（收件箱、已发送、草稿、垃圾邮件等）
- 点击文件夹触发 `selectFolder` + `fetchMessages`
- "添加账户"按钮
- "全域同步"按钮
- "导入冷数据"按钮

#### `src/renderer/components/mail/MailList.tsx`（新建）

中间邮件列表：
- 表头：复选框、发件人、主题、日期
- 排序切换
- 已读/未读状态展示
- 多选复选框
- 批量操作工具栏（标记已读、归档、删除）
- 分页（上一页/下一页）
- 搜索输入框

#### `src/renderer/components/mail/MailDetail.tsx`（新建）

右侧邮件详情：
- 发件人、收件人、日期、主题
- HTML 正文（iframe sandbox）或纯文本
- 附件列表
- 操作按钮：回复、转发、归档、删除
- 已读/未读切换

#### `src/renderer/components/mail/MailCompose.tsx`（新建）

撰写/回复邮件：
- 收件人、抄送、主题、正文（支持 HTML）
- 发送按钮
- 草稿自动保存（可选，后续实现）

#### `src/renderer/components/mail/MailSyncIndicator.tsx`（新建）

同步进度指示器：
- 底部浮动进度条
- 显示 "正在同步 XXX/XXX 封"
- 同步完成后自动消失

#### `src/renderer/components/mail/MailColdView.tsx`（新建）

冷数据浏览器：
- 按账户查看冷数据统计
- 搜索冷数据
- "一键导入全部历史邮件"按钮（含粒度选择：年/季/月）

#### `src/renderer/components/mail/MailColdManager.tsx`（新建）

冷数据文件管理器：
- 文件列表表格（文件名、时间段、邮件数、大小、创建日期）
- 操作按钮：删除、备份到目录、恢复外部文件、查看详情
- 已备份/未备份状态标记
- 全量统计汇总

### 修改文件

#### `src/renderer/components/layout/MainPanel.tsx`

将 `case 'mail'` 中的 `<MailPlaceholder />` 替换为 `<MailPanel />`。

### 验证
- [x] `npm run build` 通过，无 React 类型错误
- [x] 三栏布局在 1280x800 窗口下正常显示
- [x] 切换 Tab 后邮件面板挂载/卸载正常

---

## Phase 2D：冷数据导入 + 文件管理 + 批量操作

### 目标
实现冷数据的一次性全量下载（分文件存储）、冷数据文件管理界面、批量归档/删除。

### 功能点

#### 冷数据导入流程（文件化管理）
1. 用户选择要导入的账户、文件夹，以及拆分粒度（年/季度/月）
2. MailService 连接 IMAP，从邮件 1 开始逐批 FETCH
3. 每封邮件解析后：
   - 按 `date` 字段确定归属的时间段（如 2025 年 Q1）
   - 动态打开或创建对应文件 `{cold-store}/{accountId}/{year}_{Q1}.db`
   - 检查文件内 `messageId` UNIQUE 约束 → 是则跳过，否则插入
   - 更新主 SQLite 的 `cold_files` 注册表
4. 进度通过 `MAIL_SYNC_PROGRESS` 推送至渲染进程
5. `MailSyncIndicator` 实时展示进度条

#### 冷数据文件管理（新建组件 `MailColdManager.tsx`）
- **文件列表**：展示每个冷数据文件的信息表格
  - 文件名、时间段、邮件数量、文件大小、创建日期
  - 支持排序和筛选
- **文件操作**：
  - 🗑 删除：删除指定时间段的数据（需确认）
  - 📦 备份：选择文件，拷贝到自定义目录
  - 📥 恢复：选择外部 `.db` 文件，注册到系统中
  - 🔍 查看统计：显示单个文件的详细统计
  - 📊 全量统计：总文件数、总邮件数、总占用空间
- **备份建议**：提示哪些文件尚未备份

#### 批量归档/删除流程
1. 在 `MailList` 中多选邮件（复选框）
2. 工具栏出现：标记已读 / 归档 / 删除
3. 点击操作 → 确认对话框（删除需要）
4. 调用对应 IPC → 更新 DB → 刷新列表
5. Agent 模式：通过自然语言指令触发相同流程

### 验证
- [x] 冷导入去重正确（同一封邮件不重复下载，跨文件不重复）
- [x] 邮件按日期自动路由到正确的冷数据文件
- [x] 冷数据文件管理器：列表、删除、备份、恢复都正常
- [x] 备份文件可被重新注册并正常查询
- [x] 批量选择 → 归档/删除正常工作
- [x] 进度条实时更新
- [x] 大量邮件（万级）不阻塞 UI

---

## Phase 2E：Agent 邮件工具集成

### 目标
让 Wendy Agent 具备邮件操作能力。

### 设计

Agent 可用的邮件工具定义：

| 工具名 | 类型 | 说明 | 需确认 |
|--------|------|------|--------|
| `list_mail` | 只读 | 搜索/列出邮件 | 否 |
| `get_mail` | 只读 | 获取邮件全文 | 否 |
| `list_accounts` | 只读 | 列出邮件账户 | 否 |
| `mail_stats` | 只读 | 获取邮件统计 | 否 |
| `cold_search` | 只读 | 搜索冷数据库 | 否 |
| `archive_mail` | 写 | 归档指定邮件 | 是 |
| `delete_mail` | 写 | 删除指定邮件 | 是 |
| `send_mail` | 写 | 发送邮件 | 是 |

### 实现

在 Agent handler 中注册这些工具。当用户通过 Agent 面板发出邮件指令时：

1. Agent 解析意图，选择工具
2. 只读操作 → 直接执行，返回结果
3. 写操作 → 返回确认卡片（前端渲染确认 UI），用户确认后再执行

### 修改文件
- `src/main/ipc/agent-handlers.ts` — 注册邮件工具定义和执行逻辑
- `src/renderer/components/agent/AgentPanel.tsx` — 支持工具调用结果展示 + 确认交互

### 验证
- [x] Agent 能正确解析邮件指令
- [x] 只读操作直接返回结果
- [x] 删除操作弹出确认卡片，确认后执行
- [x] `npm run build` 通过

---

## Phase 2F：收尾和整体验证

### 目标
全面测试，确保功能完整可用。

### 检查项
- [x] `npm run build` 零错误
- [x] `npm run dev` 能启动 Electron 窗口
- [x] 邮件面板三栏布局正确
- [x] 添加 IMAP 账户成功
- [x] 同步/导入邮件数据
- [x] 邮件列表分页浏览
- [x] 查看邮件详情
- [x] 发送邮件
- [x] 批量归档/删除
- [x] 冷数据导入 + 去重 + 搜索
- [x] Agent 控制邮件（自然语言）
- [x] 同步过程中不阻塞 UI

---

## 关键约束

1. **不改动现有架构模式**：handler 注册、preload API、Zustand store 都遵循已有模板
2. **安全**：密钥用 Electron safeStorage 加密存储，不在日志中输出
3. **只读一次**：冷数据靠 `messageId` UNIQUE 约束保证不重复下载
4. **UI 不阻塞**：大批量操作使用分批 + setImmediate，进度实时推送
5. **中文计划文档**：所有后续计划文档用中文写

---

## Phase 2G: 调试与打磨（2026-05-20）

### QQ 邮箱实测发现的 Bug 及修复

1. **`mb.selectable` 始终为 `undefined`**（imapflow 1.3.3）
   - 现象：`syncAccount` 获取到 6 个邮箱，但 `.filter(mb => mb.selectable)` 过滤后为 0，0 封邮件同步
   - 修复：改用 `!mb.flags.has('\\NoSelect')` 判断文件夹是否可选
   - 文件：[mail-service.ts:647](src/main/services/mail-service.ts)

2. **`msg.flags` 类型为 `Set<string>` 非 `string[]`**
   - 现象：`(msg.flags || []).join(' ')` 抛 TypeError，同步卡在 0/N
   - 修复：改为 `[...(msg.flags as Set<string>)].join(' ')`
   - 文件：[mail-service.ts:586,697](src/main/services/mail-service.ts)

3. **`client.fetch()` 第三参数错误**
   - 现象：传了 `{ uid: true }` 对象，但 imapflow 第三参数是 `chunkSize: boolean | number`
   - 修复：移除多余的第三参数

4. **`saveFolders` DELETE + INSERT 导致 folder_id 跳变**
   - 现象：每次同步删除旧文件夹行再插入，自增 ID 变化，messages 表 `folder_id` 对不上 → 邮件列表清空
   - 修复：加 `UNIQUE INDEX(account_id, path)` + 改用 `INSERT ... ON CONFLICT DO UPDATE`
   - 文件：[mail-service.ts:159,237](src/main/services/mail-service.ts)

5. **邮件日期排序错误**
   - 现象：`String(new Date(...))` 生成本地格式字符串（"Wed May 20..."），字典序 ≠ 时间序
   - 修复：统一存储 ISO 8601 格式（`toISOString()`），字符串排序即时间排序
   - 文件：[mail-service.ts:625](src/main/services/mail-service.ts)

6. **文件夹顺序随机**
   - 现象：`getFolders()` 无 ORDER BY，SQLite 不保证返回顺序
   - 修复：按 IMAP 标准标志排序（INBOX → Sent → Drafts → Archive → Junk → Trash），中文显示名映射
   - 文件：[mail-service.ts:256,696](src/main/services/mail-service.ts)

7. **better-sqlite3 NODE_MODULE_VERSION 不匹配**
   - 现象：Electron 35 内置 Node.js NODE_MODULE_VERSION 133，系统 Node 137，无法在系统 Node 运行脚本
   - 修复：`postinstall` 脚本用 `@electron/rebuild` 重编译

### 新增功能优化

8. **同步改为两阶段异步**
   - 阶段 1：同步拉取邮件头（envelope）→ 邮件列表立即可用
   - 阶段 2：后台异步逐封拉取正文（`fetchBodies` fire-and-forget），不阻塞 UI
   - 文件：[mail-service.ts:653](src/main/services/mail-service.ts)

9. **全局状态栏**
   - 新建 `StatusBar.tsx`，固定在应用底部，所有 Tab 可见
   - 显示：邮件/PA/Wendy 服务状态灯 + 邮件同步进度 + PA 加载状态
   - 通讯时邮件灯自动点亮（黄色脉冲）
   - 文件：[StatusBar.tsx](src/renderer/components/layout/StatusBar.tsx)

10. **启动自动定位**
    - `fetchAccounts` 启动时自动选中第一个账户 → 收件箱 → 第一封邮件
    - 同步完成后自动定位到收件箱第一封邮件
    - 文件：[mail-store.ts:98,171](src/renderer/stores/mail-store.ts)

11. **重置本地数据按钮**
    - 文件夹列表底部 "重置本地数据" 按钮，清空邮件/文件夹/同步状态，保留账户设置
    - IPC 通道：`MAIL_RESET_DATA`

12. **正文按需拉取**
    - `getMessage` 先查 DB，若正文为空则从 IMAP 拉取单封邮件源码 → simpleParser 解析 → 更新 DB 缓存
    - 文件：[mail-service.ts:296](src/main/services/mail-service.ts)
