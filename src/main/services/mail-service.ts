import Database from 'better-sqlite3';
import { app, safeStorage } from 'electron';
import path from 'path';
import fs from 'fs';
import crypto from 'crypto';
import { ImapFlow } from 'imapflow';
import nodemailer from 'nodemailer';
import iconv from 'iconv-lite';
import { simpleParser } from 'mailparser';
import type {
  EmailAccount,
  EmailFolder,
  EmailMessage,
  MailAccountConfig,
  MailQuery,
  MailStats,
  MailSyncProgress,
  MailSearchResult,
  ColdStoreFile,
  ColdStoreGranularity,
  ColdStoreStats,
} from '../../shared/types';

const HOT_TABLES = `
CREATE TABLE IF NOT EXISTS accounts (
  id TEXT PRIMARY KEY,
  name TEXT NOT NULL,
  email TEXT NOT NULL UNIQUE,
  imap_host TEXT NOT NULL,
  imap_port INTEGER NOT NULL DEFAULT 993,
  smtp_host TEXT NOT NULL,
  smtp_port INTEGER NOT NULL DEFAULT 587,
  use_tls INTEGER NOT NULL DEFAULT 1,
  auth_type TEXT NOT NULL DEFAULT 'password',
  encrypted_password TEXT,
  encrypted_token TEXT,
  refresh_interval INTEGER NOT NULL DEFAULT 0,
  created_at TEXT DEFAULT (datetime('now','localtime'))
);

CREATE TABLE IF NOT EXISTS folders (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  account_id TEXT NOT NULL,
  name TEXT NOT NULL,
  path TEXT NOT NULL,
  delim TEXT DEFAULT '/',
  flags TEXT DEFAULT '',
  subscribed INTEGER DEFAULT 1,
  FOREIGN KEY (account_id) REFERENCES accounts(id) ON DELETE CASCADE
);

CREATE TABLE IF NOT EXISTS messages (
  id TEXT PRIMARY KEY,
  account_id TEXT NOT NULL,
  folder_id INTEGER NOT NULL,
  uid INTEGER NOT NULL,
  message_id TEXT,
  subject TEXT DEFAULT '',
  from_name TEXT DEFAULT '',
  from_addr TEXT DEFAULT '',
  to_list TEXT DEFAULT '',
  cc_list TEXT DEFAULT '',
  date TEXT DEFAULT '',
  size INTEGER DEFAULT 0,
  flags TEXT DEFAULT '',
  text_body TEXT,
  html_body TEXT,
  has_attachments INTEGER DEFAULT 0,
  headers TEXT DEFAULT '',
  created_at TEXT DEFAULT (datetime('now','localtime')),
  FOREIGN KEY (account_id) REFERENCES accounts(id) ON DELETE CASCADE,
  FOREIGN KEY (folder_id) REFERENCES folders(id) ON DELETE CASCADE
);

CREATE TABLE IF NOT EXISTS account_sync_state (
  account_id TEXT NOT NULL,
  folder_path TEXT NOT NULL,
  last_uid INTEGER DEFAULT 0,
  uid_validity INTEGER,
  synced_at TEXT,
  PRIMARY KEY (account_id, folder_path),
  FOREIGN KEY (account_id) REFERENCES accounts(id) ON DELETE CASCADE
);

CREATE TABLE IF NOT EXISTS cold_files (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  file_name TEXT NOT NULL UNIQUE,
  account_id TEXT NOT NULL,
  year INTEGER NOT NULL,
  quarter INTEGER DEFAULT 0,
  month INTEGER DEFAULT 0,
  start_date TEXT,
  end_date TEXT,
  message_count INTEGER DEFAULT 0,
  total_size INTEGER DEFAULT 0,
  path TEXT NOT NULL,
  backed_up INTEGER DEFAULT 0,
  created_at TEXT DEFAULT (datetime('now','localtime')),
  FOREIGN KEY (account_id) REFERENCES accounts(id) ON DELETE CASCADE
);

CREATE TABLE IF NOT EXISTS account_fetch_state (
  account_id TEXT NOT NULL,
  folder_path TEXT NOT NULL,
  last_fetched_uid INTEGER DEFAULT 0,
  PRIMARY KEY (account_id, folder_path),
  FOREIGN KEY (account_id) REFERENCES accounts(id) ON DELETE CASCADE
);

CREATE INDEX IF NOT EXISTS idx_messages_account ON messages(account_id);
CREATE INDEX IF NOT EXISTS idx_messages_folder ON messages(folder_id);
CREATE INDEX IF NOT EXISTS idx_messages_uid ON messages(account_id, folder_id, uid);
CREATE INDEX IF NOT EXISTS idx_messages_date ON messages(date);
CREATE INDEX IF NOT EXISTS idx_messages_subject ON messages(subject);
CREATE INDEX IF NOT EXISTS idx_folders_account ON folders(account_id);
CREATE INDEX IF NOT EXISTS idx_cold_files_account ON cold_files(account_id);
CREATE INDEX IF NOT EXISTS idx_sync_state_account ON account_sync_state(account_id);

CREATE TABLE IF NOT EXISTS attachments (
  id TEXT PRIMARY KEY,
  message_id TEXT NOT NULL,
  filename TEXT NOT NULL,
  content_type TEXT DEFAULT '',
  size INTEGER DEFAULT 0,
  file_path TEXT NOT NULL,
  FOREIGN KEY (message_id) REFERENCES messages(id) ON DELETE CASCADE
);
CREATE INDEX IF NOT EXISTS idx_attachments_message ON attachments(message_id);
`;

const COLD_TABLE = `
CREATE TABLE IF NOT EXISTS messages (
  id TEXT PRIMARY KEY,
  message_id TEXT UNIQUE,
  subject TEXT DEFAULT '',
  from_name TEXT DEFAULT '',
  from_addr TEXT DEFAULT '',
  to_list TEXT DEFAULT '',
  cc_list TEXT DEFAULT '',
  date TEXT DEFAULT '',
  size INTEGER DEFAULT 0,
  flags TEXT DEFAULT '',
  text_body TEXT,
  html_body TEXT,
  has_attachments INTEGER DEFAULT 0,
  headers TEXT DEFAULT '',
  downloaded_at TEXT DEFAULT (datetime('now','localtime'))
);
CREATE INDEX IF NOT EXISTS idx_cold_date ON messages(date);
CREATE INDEX IF NOT EXISTS idx_cold_subject ON messages(subject);

CREATE TABLE IF NOT EXISTS attachments (
  id TEXT PRIMARY KEY,
  message_id TEXT NOT NULL,
  filename TEXT NOT NULL,
  content_type TEXT DEFAULT '',
  size INTEGER DEFAULT 0,
  file_path TEXT NOT NULL,
  FOREIGN KEY (message_id) REFERENCES messages(id) ON DELETE CASCADE
);
CREATE INDEX IF NOT EXISTS idx_cold_attachments_message ON attachments(message_id);
`;

let instance: MailService | null = null;

export class MailService {
  private db: Database.Database;
  private coldDir: string;
  private attachmentsDir: string;
  private imapClients: Map<string, ImapFlow> = new Map();

  constructor(dbPath?: string) {
    const dataDir = dbPath || app.getPath('userData');
    const dbFile = path.join(dataDir, 'mail.db');
    this.db = new Database(dbFile);
    this.db.pragma('journal_mode = WAL');
    this.db.pragma('foreign_keys = ON');
    this.initDatabase();

    this.coldDir = path.join(dataDir, 'cold-store');
    fs.mkdirSync(this.coldDir, { recursive: true });

    this.attachmentsDir = path.join(dataDir, 'attachments');
    fs.mkdirSync(this.attachmentsDir, { recursive: true });

    this.logFile = path.join(dataDir, 'mail-sync.log');
  }

  private logFile: string;

  private syncLog(msg: string): void {
    const line = `[${new Date().toISOString()}] ${msg}\n`;
    try { fs.appendFileSync(this.logFile, line); } catch { /* ignore */ }
  }

  private initDatabase(): void {
    this.db.exec(HOT_TABLES);
    this.db.exec('CREATE UNIQUE INDEX IF NOT EXISTS idx_folders_account_path ON folders(account_id, path)');
    // Migration: add refresh_interval column if missing
    try { this.db.exec('ALTER TABLE accounts ADD COLUMN refresh_interval INTEGER NOT NULL DEFAULT 0'); } catch { /* already exists */ }
    // Migration: create attachments table if missing (for DBs created before this feature)
    try {
      this.db.exec(`CREATE TABLE IF NOT EXISTS attachments (
        id TEXT PRIMARY KEY,
        message_id TEXT NOT NULL,
        filename TEXT NOT NULL,
        content_type TEXT DEFAULT '',
        size INTEGER DEFAULT 0,
        file_path TEXT NOT NULL
      )`);
      this.db.exec('CREATE INDEX IF NOT EXISTS idx_attachments_message ON attachments(message_id)');
    } catch { /* already exists */ }
  }

  private saveAttachments(
    attachments: { filename?: string; contentType: string; content: Buffer; size: number }[],
    messageId: string,
    accountId: string,
    storeRoot: string,
    db: Database.Database,
  ): { filename: string; contentType: string; size: number }[] {
    const metas: { filename: string; contentType: string; size: number }[] = [];
    for (const att of attachments) {
      const name = att.filename || `attachment_${Date.now()}`;
      const safeName = name.replace(/[/\\:*?"<>|]/g, '_');
      const dir = path.join(storeRoot, accountId, messageId);
      fs.mkdirSync(dir, { recursive: true });
      const filePath = path.join(dir, safeName);
      fs.writeFileSync(filePath, att.content);
      const relativePath = path.relative(storeRoot, filePath);
      db.prepare('INSERT OR REPLACE INTO attachments (id, message_id, filename, content_type, size, file_path) VALUES (?, ?, ?, ?, ?, ?)')
        .run(crypto.randomUUID(), messageId, safeName, att.contentType, att.size, relativePath);
      metas.push({ filename: safeName, contentType: att.contentType, size: att.size });
    }
    return metas;
  }

  private getAttachments(messageId: string, db: Database.Database): { filename: string; contentType: string; size: number }[] {
    const rows = db.prepare('SELECT filename, content_type as contentType, size FROM attachments WHERE message_id = ?').all(messageId) as { filename: string; contentType: string; size: number }[];
    return rows;
  }

  // ── Cold file helpers ──

  private coldFilePath(accountId: string, year: number, quarter: number, month: number, granularity: ColdStoreGranularity): string {
    const accountDir = path.join(this.coldDir, accountId);
    fs.mkdirSync(accountDir, { recursive: true });
    let name: string;
    if (granularity === 'month') {
      name = `${year}_${String(month).padStart(2, '0')}.db`;
    } else if (granularity === 'quarter') {
      name = `${year}_Q${quarter}.db`;
    } else {
      name = `${year}.db`;
    }
    return path.join(accountDir, name);
  }

  private getColdDb(dbPath: string): Database.Database {
    const exists = fs.existsSync(dbPath);
    const db = new Database(dbPath);
    db.pragma('journal_mode = WAL');
    if (!exists) {
      db.exec(COLD_TABLE);
    }
    return db;
  }

  private dateToSlot(dateStr: string, granularity: ColdStoreGranularity): { year: number; quarter: number; month: number } {
    const d = new Date(dateStr);
    const year = isNaN(d.getTime()) ? 1970 : d.getFullYear();
    const month = isNaN(d.getTime()) ? 1 : d.getMonth() + 1;
    return {
      year,
      quarter: Math.ceil(month / 3),
      month,
    };
  }

  // ── Account management ──

  addAccount(config: MailAccountConfig): EmailAccount {
    const id = crypto.randomUUID();
    const encryptedPassword = config.password
      ? safeStorage.encryptString(config.password).toString('base64')
      : null;
    const encryptedToken = config.accessToken
      ? safeStorage.encryptString(config.accessToken).toString('base64')
      : null;

    this.db.prepare(`INSERT INTO accounts (id, name, email, imap_host, imap_port, smtp_host, smtp_port, use_tls, auth_type, encrypted_password, encrypted_token, refresh_interval)
      VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`).run(
      id, config.name, config.email, config.imapHost, config.imapPort,
      config.smtpHost, config.smtpPort, config.useTls ? 1 : 0,
      config.authType, encryptedPassword, encryptedToken,
      config.refreshInterval ?? 0,
    );
    return { id, name: config.name, email: config.email, imapHost: config.imapHost, imapPort: config.imapPort, smtpHost: config.smtpHost, smtpPort: config.smtpPort, useTls: config.useTls, refreshInterval: config.refreshInterval ?? 0 };
  }

  updateAccount(accountId: string, config: Partial<MailAccountConfig>): EmailAccount {
    const existing = this.db.prepare('SELECT * FROM accounts WHERE id = ?').get(accountId) as Record<string, unknown> | undefined;
    if (!existing) throw new Error(`账户 ${accountId} 不存在`);

    const name = config.name !== undefined ? config.name : existing.name;
    const email = config.email !== undefined ? config.email : existing.email;
    const imapHost = config.imapHost !== undefined ? config.imapHost : existing.imap_host;
    const imapPort = config.imapPort !== undefined ? config.imapPort : existing.imap_port;
    const smtpHost = config.smtpHost !== undefined ? config.smtpHost : existing.smtp_host;
    const smtpPort = config.smtpPort !== undefined ? config.smtpPort : existing.smtp_port;
    const useTls = config.useTls !== undefined ? config.useTls : !!(existing.use_tls as number);
    const authType = config.authType !== undefined ? config.authType : (existing.auth_type as string);

    const params: Array<unknown> = [];
    let setClauses: string[] = ['name = ?', 'email = ?', 'imap_host = ?', 'imap_port = ?', 'smtp_host = ?', 'smtp_port = ?', 'use_tls = ?', 'auth_type = ?'];
    params.push(name, email, imapHost, imapPort, smtpHost, smtpPort, useTls ? 1 : 0, authType);

    if (config.password !== undefined) {
      setClauses.push('encrypted_password = ?');
      params.push(safeStorage.encryptString(config.password).toString('base64'));
    }
    if (config.accessToken !== undefined) {
      setClauses.push('encrypted_token = ?');
      params.push(safeStorage.encryptString(config.accessToken).toString('base64'));
    }
    if (config.refreshInterval !== undefined) {
      setClauses.push('refresh_interval = ?');
      params.push(config.refreshInterval);
    }

    params.push(accountId);
    this.db.prepare(`UPDATE accounts SET ${setClauses.join(', ')} WHERE id = ?`).run(...params);

    // Release cached IMAP client so it reconnects with new settings
    this.releaseImapClient(accountId);

    return { id: accountId, name: name as string, email: email as string, imapHost: imapHost as string, imapPort: imapPort as number, smtpHost: smtpHost as string, smtpPort: smtpPort as number, useTls: useTls as boolean, refreshInterval: (config.refreshInterval ?? existing.refresh_interval ?? 0) as number };
  }

  removeAccount(accountId: string): void {
    // Delete cold files and cold attachments
    const files = this.db.prepare('SELECT path FROM cold_files WHERE account_id = ?').all(accountId) as { path: string }[];
    for (const f of files) {
      // Delete cold attachment directory for this file
      const dbBaseName = path.basename(f.path).replace('.db', '');
      const coldAttDir = path.join(this.coldDir, accountId, 'attachments', dbBaseName);
      try { fs.rmSync(coldAttDir, { recursive: true }); } catch { /* ignore */ }
      try { fs.unlinkSync(f.path); } catch { /* ignore */ }
    }
    const coldAccountDir = path.join(this.coldDir, accountId);
    try { fs.rmSync(coldAccountDir, { recursive: true }); } catch { /* ignore */ }

    // Delete hot attachments
    const hotAttDir = path.join(this.attachmentsDir, accountId);
    try { fs.rmSync(hotAttDir, { recursive: true }); } catch { /* ignore */ }

    this.db.prepare('DELETE FROM accounts WHERE id = ?').run(accountId);
  }

  listAccounts(): EmailAccount[] {
    return this.db.prepare('SELECT id, name, email, imap_host as imapHost, imap_port as imapPort, smtp_host as smtpHost, smtp_port as smtpPort, use_tls as useTls, refresh_interval as refreshInterval FROM accounts').all() as EmailAccount[];
  }

  // ── Folders ──

  saveFolders(accountId: string, folders: { name: string; path: string; delim: string; flags: string; subscribed: boolean }[]): void {
    // Delete stale folders (and their messages) no longer on the server
    const paths = folders.map((f) => f.path);
    if (paths.length > 0) {
      const placeholders = paths.map(() => '?').join(',');
      const staleIds = this.db.prepare(
        `SELECT id FROM folders WHERE account_id = ? AND path NOT IN (${placeholders})`,
      ).all(accountId, ...paths) as { id: number }[];
      for (const row of staleIds) {
        this.db.prepare('DELETE FROM messages WHERE folder_id = ?').run(row.id);
        this.db.prepare('DELETE FROM folders WHERE id = ?').run(row.id);
      }
    }

    const upsert = this.db.prepare(`
      INSERT INTO folders (account_id, name, path, delim, flags, subscribed)
      VALUES (?, ?, ?, ?, ?, ?)
      ON CONFLICT(account_id, path) DO UPDATE SET
        name = excluded.name,
        delim = excluded.delim,
        flags = excluded.flags,
        subscribed = excluded.subscribed
    `);
    const txn = this.db.transaction(() => {
      for (const f of folders) {
        upsert.run(accountId, f.name, f.path, f.delim, f.flags, f.subscribed ? 1 : 0);
      }
    });
    txn();
  }

  getFolders(accountId: string): EmailFolder[] {
    return this.db.prepare(`SELECT id, account_id as accountId, name, path, delim, flags, subscribed FROM folders WHERE account_id = ?
      ORDER BY
        CASE
          WHEN upper(path) = 'INBOX' THEN 0
          WHEN flags LIKE '%\\Sent%' THEN 1
          WHEN flags LIKE '%\\Drafts%' THEN 2
          WHEN flags LIKE '%\\Archive%' THEN 3
          WHEN flags LIKE '%\\Junk%' THEN 4
          WHEN flags LIKE '%\\Trash%' THEN 5
          ELSE 10
        END,
        path`).all(accountId) as EmailFolder[];
  }

  // ── Messages (hot) ──

  listMessages(query: MailQuery): { items: EmailMessage[]; total: number } {
    let where = 'WHERE 1=1';
    const params: (string | number | boolean)[] = [];

    if (query.accountId) {
      where += ' AND m.account_id = ?';
      params.push(query.accountId);
    }
    if (query.folderId) {
      where += ' AND m.folder_id = ?';
      params.push(query.folderId);
    }
    if (query.unreadOnly) {
      where += " AND m.flags NOT LIKE '%\\Seen%'";
    }
    if (query.search) {
      where += ' AND (m.subject LIKE ? OR m.from_name LIKE ? OR m.from_addr LIKE ? OR m.text_body LIKE ?)';
      const q = `%${query.search}%`;
      params.push(q, q, q, q);
    }

    const total = (this.db.prepare(`SELECT COUNT(*) as count FROM messages m ${where}`).get(...params) as { count: number }).count;

    const sortBy = query.sortBy || 'date';
    const sortOrder = query.sortOrder || 'desc';
    const limit = query.limit || 50;
    const offset = query.offset || 0;

    const sql = `SELECT m.* FROM messages m ${where} ORDER BY m.${sortBy} ${sortOrder} LIMIT ? OFFSET ?`;
    const items = this.db.prepare(sql).all(...params, limit, offset) as EmailMessage[];

    return { items, total };
  }

  async getMessage(messageId: string): Promise<EmailMessage | null> {
    const msg = (this.db.prepare('SELECT * FROM messages WHERE id = ?').get(messageId) as EmailMessage) || null;
    if (!msg) return null;
    if (msg.text_body || msg.html_body) {
      if (msg.has_attachments) {
        msg.attachments = this.getAttachments(messageId, this.db);
      }
      return msg;
    }

    // Parse messageId: accountId:folderId:uid
    const lastColon = messageId.lastIndexOf(':');
    const firstColon = messageId.indexOf(':');
    if (firstColon === -1 || lastColon === firstColon) return msg;

    const accountId = messageId.slice(0, firstColon);
    const folderId = parseInt(messageId.slice(firstColon + 1, lastColon), 10);
    const uid = parseInt(messageId.slice(lastColon + 1), 10);
    if (!accountId || isNaN(folderId) || isNaN(uid)) return msg;

    try {
      const folder = this.db.prepare('SELECT path FROM folders WHERE id = ? AND account_id = ?').get(folderId, accountId) as { path: string } | undefined;
      if (!folder) return msg;

      const client = await this.getImapClient(accountId);
      await client.mailboxOpen(this.decodeImapPath(folder.path));
      const fetched = client.fetch({ uid: `${uid}` }, { source: true });
      for await (const m of fetched) {
        const parsed = await simpleParser(m.source as Buffer);
        const hasAttachments = (parsed.attachments?.length || 0) > 0;
        this.db.prepare('UPDATE messages SET text_body = ?, html_body = ?, has_attachments = ?, headers = ? WHERE id = ?')
          .run(parsed.text || '', parsed.html || '', hasAttachments ? 1 : 0, JSON.stringify(parsed.headers || {}), messageId);
        msg.text_body = parsed.text || '';
        msg.html_body = parsed.html || '';
        msg.has_attachments = hasAttachments;
        if (hasAttachments) {
          msg.attachments = this.saveAttachments(
            parsed.attachments.map((a: any) => ({ filename: a.filename, contentType: a.contentType || 'application/octet-stream', content: a.content, size: a.size || a.content?.length || 0 })),
            messageId, accountId, this.attachmentsDir, this.db,
          );
        } else {
          msg.attachments = [];
        }
        break;
      }
    } catch (e) {
      console.error(`[getMessage] failed to fetch body for ${messageId}:`, e);
    }

    return msg;
  }

  // ── Sync state ──

  getSyncState(accountId: string, folderPath: string): { lastUid: number; uidValidity: number | null } {
    const row = this.db.prepare('SELECT last_uid, uid_validity FROM account_sync_state WHERE account_id = ? AND folder_path = ?').get(accountId, folderPath) as { last_uid: number; uid_validity: number | null } | undefined;
    return { lastUid: row?.last_uid || 0, uidValidity: row?.uid_validity || null };
  }

  saveSyncState(accountId: string, folderPath: string, lastUid: number, uidValidity?: number): void {
    this.db.prepare(`INSERT OR REPLACE INTO account_sync_state (account_id, folder_path, last_uid, uid_validity, synced_at)
      VALUES (?, ?, ?, ?, datetime('now','localtime'))`).run(accountId, folderPath, lastUid, uidValidity || null);
  }

  // ── Cold store ──

  coldFileList(accountId: string): ColdStoreFile[] {
    return this.db.prepare('SELECT * FROM cold_files WHERE account_id = ? ORDER BY year DESC, quarter DESC, month DESC').all(accountId) as ColdStoreFile[];
  }

  coldCount(accountId: string): ColdStoreStats {
    const row = this.db.prepare('SELECT COUNT(*) as totalFiles, SUM(message_count) as totalMessages, SUM(total_size) as totalSize, MIN(start_date) as oldestDate, MAX(end_date) as newestDate FROM cold_files WHERE account_id = ?').get(accountId) as { totalFiles: number; totalMessages: number; totalSize: number; oldestDate: string; newestDate: string };
    return {
      totalFiles: row.totalFiles || 0,
      totalMessages: row.totalMessages || 0,
      totalSize: row.totalSize || 0,
      oldestDate: row.oldestDate || '',
      newestDate: row.newestDate || '',
    };
  }

  coldFileDelete(accountId: string, fileName: string): void {
    const file = this.db.prepare('SELECT path FROM cold_files WHERE account_id = ? AND file_name = ?').get(accountId, fileName) as { path: string } | undefined;
    if (file) {
      try { fs.unlinkSync(file.path); } catch { /* ignore */ }
      this.db.prepare('DELETE FROM cold_files WHERE account_id = ? AND file_name = ?').run(accountId, fileName);
    }
  }

  coldFileBackup(accountId: string, fileName: string, targetPath: string): void {
    const file = this.db.prepare('SELECT path FROM cold_files WHERE account_id = ? AND file_name = ?').get(accountId, fileName) as { path: string } | undefined;
    if (file) {
      fs.copyFileSync(file.path, targetPath);
      this.db.prepare('UPDATE cold_files SET backed_up = 1 WHERE account_id = ? AND file_name = ?').run(accountId, fileName);
    }
  }

  coldFileRestore(accountId: string, filePath: string): ColdStoreFile {
    const stat = this.coldFileStats(filePath);
    const baseName = path.basename(filePath);
    // Copy to cold-store directory
    const destDir = path.join(this.coldDir, accountId);
    fs.mkdirSync(destDir, { recursive: true });
    const destPath = path.join(destDir, baseName);
    if (filePath !== destPath) {
      fs.copyFileSync(filePath, destPath);
    }
    // Register in DB
    this.db.prepare(`INSERT OR REPLACE INTO cold_files (file_name, account_id, year, quarter, month, start_date, end_date, message_count, total_size, path)
      VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`).run(baseName, accountId, stat.year, stat.quarter, stat.month, stat.startDate, stat.endDate, stat.messageCount, stat.totalSize, destPath);
    return stat;
  }

  coldFileStats(filePath: string): ColdStoreFile {
    const stat = fs.statSync(filePath);
    const db = this.getColdDb(filePath);
    const row = db.prepare('SELECT COUNT(*) as messageCount, MIN(date) as startDate, MAX(date) as endDate FROM messages').get() as { messageCount: number; startDate: string; endDate: string };
    db.close();
    const baseName = path.basename(filePath, '.db');
    const parts = baseName.split('_');
    const year = parseInt(parts[0]) || 0;
    const granularity: ColdStoreGranularity = baseName.includes('_Q') ? 'quarter' : baseName.includes('_') && parts.length > 1 && parts[1].length === 2 ? 'month' : 'year';
    let quarter = 0;
    let month = 0;
    if (granularity === 'quarter') {
      quarter = parseInt((parts[1] || 'Q1').replace('Q', '')) || 0;
    } else if (granularity === 'month') {
      month = parseInt(parts[1]) || 0;
    }

    return {
      fileName: baseName + '.db',
      accountId: '',
      year,
      quarter,
      month,
      startDate: row.startDate || '',
      endDate: row.endDate || '',
      messageCount: row.messageCount,
      totalSize: stat.size,
      path: filePath,
      createdAt: stat.birthtime.toISOString(),
    };
  }

  coldQuery(accountId: string, search?: string, limit?: number): MailSearchResult[] {
    const files = this.db.prepare('SELECT path FROM cold_files WHERE account_id = ?').all(accountId) as { path: string }[];
    const results: MailSearchResult[] = [];
    for (const f of files) {
      if (results.length >= (limit || 50)) break;
      try {
        const db = this.getColdDb(f.path);
        let sql = 'SELECT id, message_id, subject, from_name, from_addr, date FROM messages';
        const params: string[] = [];
        if (search) {
          sql += ' WHERE subject LIKE ? OR from_name LIKE ? OR from_addr LIKE ? OR text_body LIKE ?';
          const q = `%${search}%`;
          params.push(q, q, q, q);
        }
        sql += ` LIMIT ${(limit || 50) - results.length}`;
        const rows = db.prepare(sql).all(...params) as { id: string; message_id: string; subject: string; from_name: string; from_addr: string; date: string }[];
        for (const r of rows) {
          results.push({
            source: 'cold',
            messageId: r.id,
            subject: r.subject,
            fromName: r.from_name,
            fromAddr: r.from_addr,
            date: r.date,
            snippet: r.subject || '(无主题)',
          });
        }
        db.close();
      } catch { /* skip corrupt files */ }
    }
    return results;
  }

  // ── Stats ──

  getStats(accountId?: string): MailStats {
    let where = '';
    const params: string[] = [];
    if (accountId) {
      where = 'WHERE account_id = ?';
      params.push(accountId);
    }
    const row = this.db.prepare(`SELECT COUNT(*) as total, SUM(CASE WHEN flags NOT LIKE '%\\Seen%' THEN 1 ELSE 0 END) as unread FROM messages ${where}`).get(...params) as { total: number; unread: number };
    const coldWhere = accountId ? 'WHERE account_id = ?' : '';
    const cold = this.db.prepare(`SELECT SUM(message_count) as total, SUM(total_size) as size FROM cold_files ${coldWhere}`).get(...params) as { total: number; size: number };
    return {
      accountId,
      total: row.total || 0,
      unread: row.unread || 0,
      coldTotal: cold.total || 0,
      coldSize: cold.size || 0,
    };
  }

  // ── Search (hot + cold) ──

  searchMessages(query: string, accountIds?: string[]): MailSearchResult[] {
    const results: MailSearchResult[] = [];
    // Hot search
    let sql = "SELECT id, message_id, subject, from_name, from_addr, date, COALESCE(text_body, '') as text_body FROM messages WHERE (subject LIKE ? OR from_name LIKE ? OR from_addr LIKE ? OR text_body LIKE ?)";
    const params: string[] = [`%${query}%`, `%${query}%`, `%${query}%`, `%${query}%`];
    if (accountIds?.length) {
      sql += ` AND account_id IN (${accountIds.map(() => '?').join(',')})`;
      params.push(...accountIds);
    }
    sql += ' LIMIT 50';
    const hotRows = this.db.prepare(sql).all(...params) as { id: string; message_id: string; subject: string; from_name: string; from_addr: string; date: string; text_body: string }[];
    for (const r of hotRows) {
      results.push({
        source: 'hot',
        messageId: r.id,
        subject: r.subject,
        fromName: r.from_name,
        fromAddr: r.from_addr,
        date: r.date,
        snippet: (r.text_body || r.subject || '').substring(0, 200),
      });
    }
    // Cold search
    for (const accountId of accountIds || []) {
      results.push(...this.coldQuery(accountId, query, 50 - results.length));
    }
    return results;
  }

  // ── IMAP helpers ──

  /**
   * Decode an IMAP path that may have mixed UTF-7 / decoded segments
   * (e.g. namespace prefix "&f1F62ZAad+U-/" + decoded name "已发送").
   * Splits by delimiter and decodes only segments that look like IMAP UTF-7.
   */
  private decodeImapPath(folderPath: string): string {
    const delim = '/';
    return folderPath.split(delim).map(part => {
      if (/^&[^-]+-$/.test(part)) {
        try {
          return iconv.decode(Buffer.from(part), 'utf-7-imap').toString();
        } catch { /* keep original */ }
      }
      return part;
    }).join(delim);
  }

  private getAccountConfig(accountId: string): MailAccountConfig | null {
    const row = this.db.prepare('SELECT * FROM accounts WHERE id = ?').get(accountId) as Record<string, unknown> | undefined;
    if (!row) return null;
    const config: MailAccountConfig = {
      name: row.name as string,
      email: row.email as string,
      imapHost: row.imap_host as string,
      imapPort: row.imap_port as number,
      smtpHost: row.smtp_host as string,
      smtpPort: row.smtp_port as number,
      useTls: !!(row.use_tls as number),
      authType: (row.auth_type as 'password' | 'oauth2') || 'password',
    };
    if (row.encrypted_password) {
      config.password = safeStorage.decryptString(Buffer.from(row.encrypted_password as string, 'base64'));
    }
    if (row.encrypted_token) {
      config.accessToken = safeStorage.decryptString(Buffer.from(row.encrypted_token as string, 'base64'));
    }
    return config;
  }

  async getImapClient(accountId: string): Promise<ImapFlow> {
    const cached = this.imapClients.get(accountId);
    if (cached?.usable) return cached;
    if (cached) {
      // Stale connection — clean up before creating a new one
      try { await cached.logout(); } catch { /* dead anyway */ }
      this.imapClients.delete(accountId);
    }

    const config = this.getAccountConfig(accountId);
    if (!config) throw new Error(`账户 ${accountId} 不存在`);

    const client = new ImapFlow({
      host: config.imapHost,
      port: config.imapPort,
      secure: config.useTls,
      auth: {
        user: config.email,
        pass: config.password || config.accessToken || '',
      },
    });

    await client.connect();
    // Fix: IMAP servers may report namespace prefix in raw UTF-7 encoding
    // (e.g. "&f1F62ZAad+U-/").  Decode it so normalizePath matches decoded paths.
    this.fixNamespaceEncoding(client);
    this.imapClients.set(accountId, client);
    return client;
  }

  async releaseImapClient(accountId: string): Promise<void> {
    const client = this.imapClients.get(accountId);
    if (client) {
      try { await client.logout(); } catch { /* ignore */ }
      this.imapClients.delete(accountId);
    }
  }

  /**
   * Ensure the IMAP client's cached namespace prefix is decoded so that
   * normalizePath doesn't double-prepend when we pass a decoded path.
   * Returns a restore function; call it after mailboxOpen.
   */
  private fixNamespaceEncoding(client: ImapFlow): () => void {
    const ns = (client as any).namespace as { prefix?: string; delimiter?: string } | undefined;
    this.syncLog(`IMAP namespace: ${JSON.stringify(ns)}, enabled: [${[...(client as any).enabled?.keys?.() || []].join(', ')}]`);
    // Sina and similar servers report a non-empty namespace prefix (often the
    // "other users" namespace) while the user's folders live at root level.
    // imapflow's normalizePath prepends this prefix to every non-INBOX path,
    // causing SELECT to fail. Clear it so paths stay at root.
    if (ns?.prefix) {
      const saved = { ...ns };
      ns.prefix = '';
      ns.delimiter = ns.delimiter || '/';
      return () => { (client as any).namespace = saved; };
    }
    return () => {};
  }

  // ── Sync ──

  async syncFolder(
    accountId: string,
    folderPath: string,
    folderId: number,
    onProgress?: (p: MailSyncProgress) => void,
  ): Promise<number> {
    const client = await this.getImapClient(accountId);
    const { lastUid } = this.getSyncState(accountId, folderPath);
    const openPath = this.decodeImapPath(folderPath);
    this.syncLog(`syncFolder opening "${folderPath}" (usable=${client.usable})`);
    let mailbox;
    try {
      mailbox = await client.mailboxOpen(openPath);
    } catch (err: any) {
      this.syncLog(`syncFolder mailboxOpen FAILED "${folderPath}" (decoded="${openPath}"): ${err?.message || String(err)} (code=${err?.code}, source=${err?.source})`);
      throw err;
    }
    this.syncLog(`syncFolder opened "${folderPath}" exists=${mailbox.exists} uidNext=${mailbox.uidNext}`);

    // Some servers (e.g. Sina) report exists=0 for non-INBOX folders even when
    // messages are present. Try fetching anyway — truly empty folders just return nothing.
    const uidNext = mailbox.uidNext != null ? Number(mailbox.uidNext) : null;

    const insert = this.db.prepare(`INSERT OR REPLACE INTO messages (id, account_id, folder_id, uid, message_id, subject, from_name, from_addr, to_list, cc_list, date, size, flags, text_body, html_body, has_attachments, headers)
      VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`);

    type MsgRecord = { uid: number; flags: Set<string>; envelope: Record<string, unknown>; internalDate: string; size: number };

    const processBatch = (batch: MsgRecord[]) => {
      const txn = this.db.transaction(() => {
        for (const msg of batch) {
          const env = msg.envelope as Record<string, unknown> | undefined;
          if (!env) continue;
          const fromArr = (env.from as Array<{ name?: string; address?: string }>) || [];
          const toArr = (env.to as Array<{ name?: string; address?: string }>) || [];
          const ccArr = (env.cc as Array<{ name?: string; address?: string }>) || [];
          const id = `${accountId}:${folderId}:${msg.uid}`;
          try {
            insert.run(
              id, accountId, folderId, msg.uid,
              (env.messageId as string) || '', (env.subject as string) || '',
              fromArr[0]?.name || '', fromArr[0]?.address || '',
              toArr.map((t) => `${t.name || ''} <${t.address}>`).join(', '),
              ccArr.map((t) => `${t.name || ''} <${t.address}>`).join(', '),
              msg.internalDate ? new Date(msg.internalDate as unknown as string | Date).toISOString() : '', Number(msg.size) || 0,
              [...msg.flags].join(' '),
              null, null, 0, '',
            );
          } catch (rowErr) {
            console.error(`[syncFolder] failed to insert msg uid=${msg.uid}:`, rowErr);
          }
        }
      });
      txn();
    };

    let synced = 0;

    if (lastUid === 0) {
      // ── First sync: one-shot UID fetch (reliable across all IMAP servers) ──
      const expectedTotal = Number(mailbox.exists) || 0;
      this.syncLog(`first-fetch folder="${folderPath}" exists=${mailbox.exists} uidNext=${uidNext} lastUid=${lastUid}`);
      onProgress?.({ accountId, folderPath, phase: 'headers', current: 0, total: expectedTotal });

      const batch: MsgRecord[] = [];
      try {
        const fetched = client.fetch(
          { uid: '1:*' },
          { uid: true, flags: true, envelope: true, internalDate: true, size: true },
          { uid: true },
        );
        for await (const msg of fetched) {
          batch.push(msg as unknown as MsgRecord);
          if (batch.length % 10 === 0) {
            onProgress?.({ accountId, folderPath, phase: 'headers', current: batch.length, total: expectedTotal });
          }
        }
      } catch (err) {
        this.syncLog(`first-fetch FAILED folder="${folderPath}": ${(err as Error)?.message || String(err)}`);
      }

      if (batch.length > 0) {
        processBatch(batch);
        synced = batch.length;
        const highestUid = Math.max(...batch.map((m) => m.uid));
        this.saveSyncState(accountId, folderPath, highestUid);
      }
    } else {
      // ── Incremental sync: always attempt, server returns empty set when range is void ──
      const expectedTotalInc = Number(mailbox.exists) || 0;
      this.syncLog(`incr-fetch folder="${folderPath}" exists=${mailbox.exists} uidNext=${uidNext} lastUid=${lastUid}`);
      onProgress?.({ accountId, folderPath, phase: 'headers', current: 0, total: expectedTotalInc });

      const batch: MsgRecord[] = [];
      try {
        const fetched = client.fetch(
          { uid: `${lastUid + 1}:*` },
          { uid: true, flags: true, envelope: true, internalDate: true, size: true },
          { uid: true },
        );
        for await (const msg of fetched) {
          batch.push(msg as unknown as MsgRecord);
          if (batch.length % 10 === 0) {
            onProgress?.({ accountId, folderPath, phase: 'headers', current: batch.length, total: expectedTotalInc });
          }
        }
      } catch (err) {
        this.syncLog(`incr-fetch FAILED folder="${folderPath}" uid>${lastUid}: ${(err as Error)?.message || String(err)}`);
      }

      if (batch.length > 0) {
        processBatch(batch);
        synced = batch.length;
        const highestUid = Math.max(...batch.map((m) => m.uid));
        this.saveSyncState(accountId, folderPath, highestUid);
      }
    }

    onProgress?.({ accountId, folderPath, phase: 'complete', current: synced, total: synced });
    return synced;
  }

  async fetchBodies(accountId: string, onProgress?: (p: MailSyncProgress) => void): Promise<number> {
    const needBody = this.db.prepare(
      `SELECT m.id, m.uid, m.folder_id, f.path as folder_path
       FROM messages m JOIN folders f ON m.folder_id = f.id
       WHERE m.account_id = ? AND m.text_body IS NULL AND m.html_body IS NULL
       ORDER BY m.uid`
    ).all(accountId) as Array<{ id: string; uid: number; folder_id: number; folder_path: string }>;

    if (needBody.length === 0) {
      onProgress?.({ accountId, folderPath: '', phase: 'body-done', current: 0, total: 0 });
      return 0;
    }

    // Group by folder to avoid re-opening the same mailbox thousands of times
    const byFolder = new Map<string, Array<{ id: string; uid: number }>>();
    for (const row of needBody) {
      const list = byFolder.get(row.folder_path);
      if (list) list.push({ id: row.id, uid: row.uid });
      else byFolder.set(row.folder_path, [{ id: row.id, uid: row.uid }]);
    }

    let client = await this.getImapClient(accountId);
    let done = 0;
    const total = needBody.length;

    this.syncLog(`fetchBodies: ${total} messages across ${byFolder.size} folders`);

    for (const [folderPath, messages] of byFolder) {
      try {
        await client.mailboxOpen(this.decodeImapPath(folderPath));
      } catch (e) {
        this.syncLog(`fetchBodies: mailboxOpen failed for "${folderPath}": ${String(e)}`);
        done += messages.length;
        continue;
      }

      // Fetch one at a time — batch fetch locks the UI on slow connections
      for (const row of messages) {
        // If the connection died, get a fresh one and re-open this folder
        if (!client.usable) {
          client = await this.getImapClient(accountId);
          try {
            await client.mailboxOpen(this.decodeImapPath(folderPath));
          } catch { continue; }
        }
        try {
          const stream = client.fetch(
            { uid: String(row.uid) },
            { source: true },
            { uid: true },
          );
          for await (const m of stream) {
            try {
              const parsed = await simpleParser((m as any).source as Buffer);
              const hasAttachments = (parsed.attachments?.length || 0) > 0;
              this.db.prepare('UPDATE messages SET text_body = ?, html_body = ?, has_attachments = ?, headers = ? WHERE id = ?')
                .run(parsed.text || '', parsed.html || '', hasAttachments ? 1 : 0, JSON.stringify(parsed.headers || {}), row.id);
              if (hasAttachments) {
                this.saveAttachments(
                  parsed.attachments.map((a: any) => ({ filename: a.filename, contentType: a.contentType || 'application/octet-stream', content: a.content, size: a.size || a.content?.length || 0 })),
                  row.id, accountId, this.attachmentsDir, this.db,
                );
              }
            } catch { /* skip corrupt message */ }
          }
        } catch { /* skip this message */ }
        done++;
        onProgress?.({ accountId, folderPath, phase: 'fetch-body', current: done, total });
      }
    }

    onProgress?.({ accountId, folderPath: '', phase: 'body-done', current: done, total });
    this.syncLog(`fetchBodies done: ${done} bodies fetched`);
    return done;
  }

  async syncAccount(accountId: string, onProgress?: (p: MailSyncProgress) => void): Promise<{ synced: number; error?: string }> {
    try {
      const client = await this.getImapClient(accountId);
      const allMailboxes = await client.list();
      this.syncLog(`client.list() returned ${allMailboxes.length} mailboxes: [${allMailboxes.map(mb => mb.path).join(', ')}]`);

      // Use paths exactly as returned by the server — imapflow's encodePath
      // handles UTF-7 re-encoding for mailboxOpen.  Stripping "prefixes" was
      // removing real IMAP hierarchy (e.g.  &f1F62ZAad+U-/已发送 on Sina).
      const mailboxes = allMailboxes;

      // Sort: INBOX → Sent → Drafts → Archive → Junk → Trash → others
      const folderPriority = (mb: typeof mailboxes[0]): number => {
        if (mb.path.toUpperCase() === 'INBOX') return 0;
        if (mb.flags.has('\\Sent')) return 1;
        if (mb.flags.has('\\Drafts')) return 2;
        if (mb.flags.has('\\Archive')) return 3;
        if (mb.flags.has('\\Junk')) return 4;
        if (mb.flags.has('\\Trash')) return 5;
        return 10;
      };

      const chineseName = (mb: typeof mailboxes[0]): string => {
        if (mb.path.toUpperCase() === 'INBOX') return '收件箱';
        if (mb.flags.has('\\Sent')) return '已发送';
        if (mb.flags.has('\\Drafts')) return '草稿箱';
        if (mb.flags.has('\\Trash')) return '已删除';
        if (mb.flags.has('\\Junk')) return '垃圾邮件';
        if (mb.flags.has('\\Archive')) return '归档';
        return mb.name || mb.path;
      };

      const folders = mailboxes
        .filter((mb) => !mb.flags.has('\\NoSelect'))
        .sort((a, b) => folderPriority(a) - folderPriority(b) || a.path.localeCompare(b.path))
        .map((mb) => ({ name: chineseName(mb), path: mb.path, delim: mb.delimiter || '/', flags: [...mb.flags].join(' ') || '', subscribed: !!mb.subscribed }));

      // Save folders first
      this.saveFolders(accountId, folders);
      const dbFolders = this.getFolders(accountId);

      onProgress?.({ accountId, folderPath: '', phase: 'folder-list', current: 0, total: folders.length });

      let totalSynced = 0;
      this.syncLog(`folders to sync (${dbFolders.length}): [${dbFolders.map(f => f.path).join(', ')}]`);
      for (const f of dbFolders) {
        try {
          const n = await this.syncFolder(accountId, f.path, f.id, onProgress);
          totalSynced += n;
          this.syncLog(`folder "${f.path}" synced=${n}`);
        } catch (err: any) {
          this.syncLog(`folder "${f.path}" FAILED: ${err?.message || String(err)}`);
        }
      }

      onProgress?.({ accountId, folderPath: '', phase: 'complete', current: totalSynced, total: totalSynced });

      // Start background body fetch – don't block the sync response
      if (totalSynced > 0 && onProgress) {
        const progress = onProgress;
        this.fetchBodies(accountId, progress).catch(e => {
          console.error(`[syncAccount] background body fetch error:`, e);
        });
      }

      return { synced: totalSynced };
    } catch (e: any) {
      return { synced: 0, error: e.message || String(e) };
    }
  }

  // ── Cold ingest ──

  async coldIngest(
    accountId: string,
    folderPath: string,
    granularity: ColdStoreGranularity,
    onProgress?: (p: MailSyncProgress) => void,
  ): Promise<{ ingested: number; error?: string }> {
    try {
      const client = await this.getImapClient(accountId);
      const mailbox = await client.mailboxOpen(this.decodeImapPath(folderPath));
      const total = mailbox.exists;
      if (total === 0) {
        onProgress?.({ accountId, folderPath, phase: 'complete', current: 0, total: 0 });
        return { ingested: 0 };
      }

      const BATCH = 20;
      let ingested = 0;
      let currentSeq = 1;

      // Track which cold files we touch
      const touchedFiles = new Map<string, { path: string; year: number; quarter: number; month: number; minDate: string; maxDate: string; count: number }>();

      while (currentSeq <= total) {
        const endSeq = Math.min(currentSeq + BATCH - 1, total);
        onProgress?.({ accountId, folderPath, phase: 'syncing', current: currentSeq - 1, total });

        // Collect messages from async iterator
        const batch: Array<{ uid: number; flags: string[]; source: Buffer; internalDate: string; size: number }> = [];
        const fetched = client.fetch(
          { seq: `${currentSeq}:${endSeq}` },
          { uid: true, flags: true, source: true, internalDate: true, size: true },
        );
        for await (const msg of fetched) {
          batch.push(msg as unknown as typeof batch[0]);
        }

        for (const msg of batch) {
          try {
            const parsed = await simpleParser(msg.source);
            const dateStr = parsed.date
              ? new Date(parsed.date as unknown as string | Date).toISOString()
              : msg.internalDate
                ? new Date(msg.internalDate as unknown as string | Date).toISOString()
                : '';
            const slot = this.dateToSlot(dateStr, granularity);
            const filePath = this.coldFilePath(accountId, slot.year, slot.quarter, slot.month, granularity);
            const key = path.basename(filePath);

            const coldDb = this.getColdDb(filePath);
            const insertCold = coldDb.prepare(`INSERT OR IGNORE INTO messages (id, message_id, subject, from_name, from_addr, to_list, cc_list, date, size, flags, text_body, html_body, has_attachments, headers)
              VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`);

            const messageId = parsed.messageId || `${accountId}:${folderPath}:${msg.uid}`;
            const coldId = crypto.randomUUID();
            const hasAttachments = (parsed.attachments?.length || 0) > 0;
            const result = insertCold.run(
              coldId, messageId,
              parsed.subject || '', parsed.from?.text || '', parsed.from?.value?.[0]?.address || '',
              parsed.to?.text || '', parsed.cc?.text || '',
              dateStr, msg.size || 0,
              [...msg.flags].join(' '),
              parsed.text || '', parsed.html || '',
              hasAttachments ? 1 : 0,
              JSON.stringify(parsed.headers || {}),
            );

            if (hasAttachments && result.changes > 0) {
              // Copy attachments to cold store: cold-store/{accountId}/attachments/{dbBaseName}/{msg_id}/
              const dbBaseName = path.basename(filePath).replace('.db', '');
              const coldAttRoot = path.join(this.coldDir, accountId, 'attachments', dbBaseName);
              this.saveAttachments(
                parsed.attachments.map((a: any) => ({ filename: a.filename, contentType: a.contentType || 'application/octet-stream', content: a.content, size: a.size || a.content?.length || 0 })),
                coldId, '', coldAttRoot, coldDb,
              );
            }

            if (result.changes > 0) {
              ingested++;
              const existing = touchedFiles.get(key);
              if (existing) {
                existing.count++;
                if (dateStr && dateStr < existing.minDate) existing.minDate = dateStr;
                if (dateStr && dateStr > existing.maxDate) existing.maxDate = dateStr;
              } else {
                touchedFiles.set(key, { path: filePath, year: slot.year, quarter: slot.quarter, month: slot.month, minDate: dateStr, maxDate: dateStr, count: 1 });
              }
            }

            coldDb.close();
          } catch { /* skip corrupt messages */ }
        }

        currentSeq = endSeq + 1;
        await new Promise((r) => setImmediate(r));
      }

      // Register/update cold files in main DB
      const upsertFile = this.db.prepare(`INSERT OR REPLACE INTO cold_files (file_name, account_id, year, quarter, month, start_date, end_date, message_count, total_size, path)
        VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`);
      const txn = this.db.transaction(() => {
        for (const [name, info] of touchedFiles) {
          const size = fs.existsSync(info.path) ? fs.statSync(info.path).size : 0;
          upsertFile.run(name, accountId, info.year, info.quarter, info.month, info.minDate, info.maxDate, info.count, size, info.path);
        }
      });
      txn();

      onProgress?.({ accountId, folderPath, phase: 'complete', current: ingested, total: ingested });
      return { ingested };
    } catch (e: any) {
      return { ingested: 0, error: e.message || String(e) };
    }
  }

  // ── Send ──

  async sendMessage(options: { accountId: string; to: string; subject: string; body: string; cc?: string }): Promise<{ sent: boolean; error?: string }> {
    try {
      const config = this.getAccountConfig(options.accountId);
      if (!config) return { sent: false, error: '账户不存在' };

      const transporter = nodemailer.createTransport({
        host: config.smtpHost,
        port: config.smtpPort,
        secure: config.smtpPort === 465,
        auth: {
          user: config.email,
          pass: config.password || config.accessToken || '',
        },
      });

      await transporter.sendMail({
        from: config.email,
        to: options.to,
        cc: options.cc,
        subject: options.subject,
        text: options.body,
      });

      return { sent: true };
    } catch (e: any) {
      return { sent: false, error: e.message || String(e) };
    }
  }

  // ── Batch actions ──

  archiveMessages(accountId: string, messageIds: string[]): { archived: number } {
    const archiveLabel = '\\Archive';
    const update = this.db.prepare(`UPDATE messages SET flags = CASE WHEN flags LIKE '%${archiveLabel}%' THEN flags ELSE flags || ' ${archiveLabel}' END WHERE id = ? AND account_id = ?`);
    const txn = this.db.transaction(() => {
      for (const id of messageIds) {
        update.run(id, accountId);
      }
    });
    txn();
    return { archived: messageIds.length };
  }

  deleteMessages(accountId: string, messageIds: string[]): { deleted: number } {
    // Delete attachment files before removing DB rows
    for (const id of messageIds) {
      // Hot attachments
      const hotDir = path.join(this.attachmentsDir, accountId, id);
      try { fs.rmSync(hotDir, { recursive: true }); } catch { /* ignore */ }
      // Cold attachments are in cold-store, cleaned when cold files are removed
    }
    // DB foreign key cascade will delete attachment rows
    const del = this.db.prepare('DELETE FROM messages WHERE id = ? AND account_id = ?');
    const txn = this.db.transaction(() => {
      for (const id of messageIds) {
        del.run(id, accountId);
      }
    });
    txn();
    return { deleted: messageIds.length };
  }

  markRead(accountId: string, messageIds: string[], isRead: boolean): { updated: number } {
    if (isRead) {
      const update = this.db.prepare("UPDATE messages SET flags = CASE WHEN flags NOT LIKE '%\\\\Seen%' THEN flags || ' \\\\Seen' ELSE flags END WHERE id = ? AND account_id = ?");
      const txn = this.db.transaction(() => {
        for (const id of messageIds) update.run(id, accountId);
      });
      txn();
    } else {
      const update = this.db.prepare("UPDATE messages SET flags = REPLACE(flags, '\\\\Seen', '') WHERE id = ? AND account_id = ?");
      const txn = this.db.transaction(() => {
        for (const id of messageIds) update.run(id, accountId);
      });
      txn();
    }
    return { updated: messageIds.length };
  }

  // ── Cleanup ──

  resetData(accountId: string): void {
    this.db.prepare('DELETE FROM messages WHERE account_id = ?').run(accountId);
    this.db.prepare('DELETE FROM folders WHERE account_id = ?').run(accountId);
    this.db.prepare('DELETE FROM account_sync_state WHERE account_id = ?').run(accountId);
    this.db.prepare('DELETE FROM cold_files WHERE account_id = ?').run(accountId);
    // Clean up attachment files
    const hotAttDir = path.join(this.attachmentsDir, accountId);
    try { fs.rmSync(hotAttDir, { recursive: true }); } catch { /* ignore */ }
    const coldAccountDir = path.join(this.coldDir, accountId);
    try { fs.rmSync(coldAccountDir, { recursive: true }); } catch { /* ignore */ }
  }

  close(): void {
    for (const [id, client] of this.imapClients) {
      try { client.logout(); } catch { /* ignore */ }
    }
    this.imapClients.clear();
    this.db.close();
  }

  // ── Singleton ──

  static getInstance(dbPath?: string): MailService {
    if (!instance) {
      instance = new MailService(dbPath);
    }
    return instance;
  }
}
