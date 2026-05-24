import * as electron from 'electron';
import { IPC } from '../shared/ipc-channels';
import type {
  ScheduleEvent, WishlistItem, BankCard,
  AgentSession, AgentChunk, ServiceState,
  EmailAccount, EmailFolder, EmailMessage,
  MailAccountConfig, MailQuery, MailStats,
  MailSyncProgress, MailSearchResult,
  ColdStoreFile, ColdStoreStats,
} from '../shared/types';

const api = {
  // App
  ping: () => electron.ipcRenderer.invoke(IPC.APP_PING),
  getServiceStatus: () => electron.ipcRenderer.invoke(IPC.APP_SERVICE_STATUS) as Promise<ServiceState>,
  checkServiceHealth: () => electron.ipcRenderer.invoke(IPC.APP_CHECK_SERVICE_HEALTH) as Promise<ServiceState>,
  onServiceStatus: (cb: (status: ServiceState) => void) => {
    const listener = (_e: electron.IpcRendererEvent, data: ServiceState) => cb(data);
    electron.ipcRenderer.on(IPC.APP_SERVICE_STATUS, listener);
    return () => electron.ipcRenderer.removeListener(IPC.APP_SERVICE_STATUS, listener);
  },

  // Wishlist
  getWishlist: (status?: string) =>
    electron.ipcRenderer.invoke(IPC.PA_GET_WISHLIST, status) as Promise<{ items: WishlistItem[]; total: number }>,
  createWishlist: (data: Partial<WishlistItem>) =>
    electron.ipcRenderer.invoke(IPC.PA_CREATE_WISHLIST, data) as Promise<WishlistItem>,
  updateWishlist: (id: number, data: Partial<WishlistItem>) =>
    electron.ipcRenderer.invoke(IPC.PA_UPDATE_WISHLIST, id, data) as Promise<WishlistItem>,
  deleteWishlist: (id: number) =>
    electron.ipcRenderer.invoke(IPC.PA_DELETE_WISHLIST, id) as Promise<{ deleted: boolean }>,

  // Cards
  getCards: (cardCategory?: string, locationType?: string, sort?: string) =>
    electron.ipcRenderer.invoke(IPC.PA_GET_CARDS, cardCategory, locationType, sort) as Promise<{ items: BankCard[]; total: number }>,
  getCard: (id: number) =>
    electron.ipcRenderer.invoke(IPC.PA_GET_CARD, id) as Promise<BankCard>,
  createCard: (data: Partial<BankCard>) =>
    electron.ipcRenderer.invoke(IPC.PA_CREATE_CARD, data) as Promise<BankCard>,
  updateCard: (id: number, data: Partial<BankCard>) =>
    electron.ipcRenderer.invoke(IPC.PA_UPDATE_CARD, id, data) as Promise<BankCard>,
  deleteCard: (id: number) =>
    electron.ipcRenderer.invoke(IPC.PA_DELETE_CARD, id) as Promise<{ deleted: boolean }>,

  // Mail
  addMailAccount: (config: MailAccountConfig) =>
    electron.ipcRenderer.invoke(IPC.MAIL_ADD_ACCOUNT, config) as Promise<EmailAccount>,
  removeMailAccount: (accountId: string) =>
    electron.ipcRenderer.invoke(IPC.MAIL_REMOVE_ACCOUNT, accountId) as Promise<{ deleted: boolean }>,
  updateMailAccount: (accountId: string, config: Partial<MailAccountConfig>) =>
    electron.ipcRenderer.invoke(IPC.MAIL_UPDATE_ACCOUNT, accountId, config) as Promise<EmailAccount>,
  listMailAccounts: () =>
    electron.ipcRenderer.invoke(IPC.MAIL_LIST_ACCOUNTS) as Promise<EmailAccount[]>,
  listMailFolders: (accountId: string) =>
    electron.ipcRenderer.invoke(IPC.MAIL_LIST_FOLDERS, accountId) as Promise<EmailFolder[]>,
  listMailMessages: (query: MailQuery) =>
    electron.ipcRenderer.invoke(IPC.MAIL_LIST_MESSAGES, query) as Promise<{ items: EmailMessage[]; total: number }>,
  getMailMessage: (messageId: string) =>
    electron.ipcRenderer.invoke(IPC.MAIL_GET_MESSAGE, messageId) as Promise<EmailMessage | null>,
  sendMail: (options: Record<string, unknown>) =>
    electron.ipcRenderer.invoke(IPC.MAIL_SEND, options) as Promise<{ sent: boolean; error?: string }>,
  syncMailAccount: (accountId: string) =>
    electron.ipcRenderer.invoke(IPC.MAIL_SYNC_ACCOUNT, accountId) as Promise<{ synced: number; error?: string }>,
  archiveMailMessages: (accountId: string, messageIds: string[]) =>
    electron.ipcRenderer.invoke(IPC.MAIL_ARCHIVE_MESSAGES, accountId, messageIds) as Promise<{ archived: number }>,
  deleteMailMessages: (accountId: string, messageIds: string[]) =>
    electron.ipcRenderer.invoke(IPC.MAIL_DELETE_MESSAGES, accountId, messageIds) as Promise<{ deleted: number }>,
  markMailRead: (accountId: string, messageIds: string[], isRead: boolean) =>
    electron.ipcRenderer.invoke(IPC.MAIL_MARK_READ, accountId, messageIds, isRead) as Promise<{ updated: number }>,
  getMailStats: (accountId?: string) =>
    electron.ipcRenderer.invoke(IPC.MAIL_GET_STATS, accountId) as Promise<MailStats>,
  searchMail: (query: string, accountIds?: string[]) =>
    electron.ipcRenderer.invoke(IPC.MAIL_SEARCH, query, accountIds) as Promise<MailSearchResult[]>,
  coldStoreMail: (accountId: string, folderPath: string, granularity: string) =>
    electron.ipcRenderer.invoke(IPC.MAIL_COLD_STORE, accountId, folderPath, granularity) as Promise<{ ingested: number }>,
  coldQueryMail: (accountId: string, search?: string, limit?: number) =>
    electron.ipcRenderer.invoke(IPC.MAIL_COLD_QUERY, accountId, search, limit) as Promise<MailSearchResult[]>,
  coldCountMail: (accountId: string) =>
    electron.ipcRenderer.invoke(IPC.MAIL_COLD_COUNT, accountId) as Promise<ColdStoreStats>,
  coldFileListMail: (accountId: string) =>
    electron.ipcRenderer.invoke(IPC.MAIL_COLD_FILE_LIST, accountId) as Promise<ColdStoreFile[]>,
  coldFileDeleteMail: (accountId: string, fileName: string) =>
    electron.ipcRenderer.invoke(IPC.MAIL_COLD_FILE_DELETE, accountId, fileName) as Promise<{ deleted: boolean }>,
  coldFileBackupMail: (accountId: string, fileName: string, targetPath: string) =>
    electron.ipcRenderer.invoke(IPC.MAIL_COLD_FILE_BACKUP, accountId, fileName, targetPath) as Promise<{ backedUp: boolean }>,
  coldFileRestoreMail: (accountId: string, filePath: string) =>
    electron.ipcRenderer.invoke(IPC.MAIL_COLD_FILE_RESTORE, accountId, filePath) as Promise<ColdStoreFile>,
  coldFileStatsMail: (filePath: string) =>
    electron.ipcRenderer.invoke(IPC.MAIL_COLD_FILE_STATS, filePath) as Promise<ColdStoreFile>,
  resetMailData: (accountId: string) =>
    electron.ipcRenderer.invoke(IPC.MAIL_RESET_DATA, accountId) as Promise<{ reset: boolean }>,
  onMailSyncProgress: (cb: (progress: MailSyncProgress) => void) => {
    const listener = (_e: electron.IpcRendererEvent, data: MailSyncProgress) => cb(data);
    electron.ipcRenderer.on(IPC.MAIL_SYNC_PROGRESS, listener);
    return () => electron.ipcRenderer.removeListener(IPC.MAIL_SYNC_PROGRESS, listener);
  },
  onNewMail: (cb: (message: EmailMessage) => void) => {
    const listener = (_e: electron.IpcRendererEvent, data: EmailMessage) => cb(data);
    electron.ipcRenderer.on(IPC.MAIL_NEW_MAIL, listener);
    return () => electron.ipcRenderer.removeListener(IPC.MAIL_NEW_MAIL, listener);
  },

  // Agent (Wendy) — stub for Phase 3
  startAgentSession: () => electron.ipcRenderer.invoke(IPC.AGENT_START_SESSION) as Promise<string>,
  sendAgentMessage: (sessionId: string, message: string) =>
    electron.ipcRenderer.invoke(IPC.AGENT_SEND_MESSAGE, sessionId, message),
  listAgentSessions: () => electron.ipcRenderer.invoke(IPC.AGENT_LIST_SESSIONS) as Promise<AgentSession[]>,
  onAgentChunk: (cb: (chunk: AgentChunk) => void) => {
    const listener = (_e: electron.IpcRendererEvent, data: AgentChunk) => cb(data);
    electron.ipcRenderer.on(IPC.AGENT_CHUNK, listener);
    return () => electron.ipcRenderer.removeListener(IPC.AGENT_CHUNK, listener);
  },
  onAgentStatus: (cb: (status: string) => void) => {
    const listener = (_e: electron.IpcRendererEvent, data: string) => cb(data);
    electron.ipcRenderer.on(IPC.AGENT_STATUS, listener);
    return () => electron.ipcRenderer.removeListener(IPC.AGENT_STATUS, listener);
  },

  // Agent mail tools (Phase 2E)
  listAgentTools: () => electron.ipcRenderer.invoke(IPC.AGENT_TOOL_LIST),
  callAgentTool: (name: string, args: Record<string, unknown>) =>
    electron.ipcRenderer.invoke(IPC.AGENT_TOOL_CALL, name, args),
  confirmAgentTool: (name: string, args: Record<string, unknown>) =>
    electron.ipcRenderer.invoke(IPC.AGENT_TOOL_CONFIRM, name, args),

  // Bridge
  bridgeSend: (to: string, message: string) =>
    electron.ipcRenderer.invoke(IPC.BRIDGE_SEND, to, message) as Promise<{ taskId: string }>,
  bridgeCheck: () =>
    electron.ipcRenderer.invoke(IPC.BRIDGE_CHECK) as Promise<{ tasks: unknown[] }>,
  bridgeReply: (taskId: string, result: string) =>
    electron.ipcRenderer.invoke(IPC.BRIDGE_REPLY, taskId, result),

  // Calendar (CalDAV)
  getCalendarEvents: (from?: string, to?: string) =>
    electron.ipcRenderer.invoke(IPC.CALENDAR_GET_EVENTS, from, to) as Promise<ScheduleEvent[]>,
  createCalendarEvent: (data: Partial<ScheduleEvent>) =>
    electron.ipcRenderer.invoke(IPC.CALENDAR_CREATE_EVENT, data) as Promise<ScheduleEvent>,
  updateCalendarEvent: (id: number, data: Partial<ScheduleEvent>) =>
    electron.ipcRenderer.invoke(IPC.CALENDAR_UPDATE_EVENT, id, data),
  deleteCalendarEvent: (id: number) =>
    electron.ipcRenderer.invoke(IPC.CALENDAR_DELETE_EVENT, id),

  // Settings
  getSettings: () => electron.ipcRenderer.invoke(IPC.SETTINGS_GET) as Promise<{ paUrl: string; hideDoneSchedule: boolean; caldavUrl: string; caldavUser: string; caldavPass: string; paRefreshInterval: number; calendarRefreshInterval: number }>,
  updateSettings: (patch: { paUrl?: string; hideDoneSchedule?: boolean; caldavUrl?: string; caldavUser?: string; caldavPass?: string; paRefreshInterval?: number; calendarRefreshInterval?: number }) =>
    electron.ipcRenderer.invoke(IPC.SETTINGS_SET, patch) as Promise<{ paUrl: string; hideDoneSchedule: boolean; caldavUrl: string; caldavUser: string; caldavPass: string; paRefreshInterval: number; calendarRefreshInterval: number }>,

  // Unified Search
  searchAll: (query: string) =>
    electron.ipcRenderer.invoke(IPC.SEARCH_ALL, query) as Promise<{
      emails: unknown[];
      cards: unknown[];
      schedule: unknown[];
      wishlist: unknown[];
    }>,
};

electron.contextBridge.exposeInMainWorld('electronAPI', api);

export type ElectronAPI = typeof api;
