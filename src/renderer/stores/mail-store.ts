import { create } from 'zustand';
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
  ColdStoreStats,
} from '../../shared/types';

interface MailState {
  accounts: EmailAccount[];
  folders: Record<string, EmailFolder[]>;
  messages: EmailMessage[];
  totalMessages: number;
  selectedAccountId: string | null;
  selectedFolderId: number | null;
  selectedMessage: EmailMessage | null;
  syncProgress: MailSyncProgress | null;
  mailStats: MailStats | null;
  coldStats: Record<string, ColdStoreStats>;
  coldFiles: Record<string, ColdStoreFile[]>;
  searchResults: MailSearchResult[];
  loading: boolean;
  syncing: Set<string>;
  error: string | null;
  viewMode: 'mail' | 'cold' | 'cold-manager';
  setViewMode: (mode: 'mail' | 'cold' | 'cold-manager') => void;

  // Accounts
  fetchAccounts: () => Promise<void>;
  addAccount: (config: MailAccountConfig) => Promise<void>;
  removeAccount: (accountId: string) => Promise<void>;
  updateAccount: (accountId: string, config: Partial<MailAccountConfig>) => Promise<void>;

  // Folders
  fetchFolders: (accountId: string) => Promise<void>;

  // Messages
  fetchMessages: (query: MailQuery) => Promise<void>;
  selectMessage: (messageId: string) => Promise<void>;

  // Actions
  sendMessage: (options: Record<string, unknown>) => Promise<{ sent: boolean; error?: string }>;
  syncAccount: (accountId: string) => Promise<void>;
  archiveMessages: (accountId: string, messageIds: string[]) => Promise<void>;
  deleteMessages: (accountId: string, messageIds: string[]) => Promise<void>;
  markRead: (accountId: string, messageIds: string[], isRead: boolean) => Promise<void>;

  // Cold store
  coldStore: (accountId: string, folderPath: string, granularity: string) => Promise<void>;
  coldSearch: (accountId: string, search?: string, limit?: number) => Promise<void>;
  fetchColdStats: (accountId: string) => Promise<void>;
  fetchColdFiles: (accountId: string) => Promise<void>;
  deleteColdFile: (accountId: string, fileName: string) => Promise<void>;
  backupColdFile: (accountId: string, fileName: string, targetPath: string) => Promise<void>;
  restoreColdFile: (accountId: string, filePath: string) => Promise<void>;

  // Search
  searchMail: (query: string, accountIds?: string[]) => Promise<void>;

  // Stats
  fetchStats: (accountId?: string) => Promise<void>;

  // Reset
  resetData: (accountId: string) => Promise<void>;

  // Selection
  selectAccount: (accountId: string) => Promise<void>;
  selectFolder: (accountId: string, folderId: number) => Promise<void>;

  // Push listeners
  initPushListeners: () => () => void;
}

export const useMailStore = create<MailState>((set, get) => ({
  accounts: [],
  folders: {},
  messages: [],
  totalMessages: 0,
  selectedAccountId: null,
  selectedFolderId: null,
  selectedMessage: null,
  syncProgress: null,
  mailStats: null,
  coldStats: {},
  coldFiles: {},
  searchResults: [],
  loading: false,
  syncing: new Set(),
  error: null,
  viewMode: 'mail',
  setViewMode: (mode) => set({ viewMode: mode }),

  fetchAccounts: async () => {
    set({ loading: true, error: null });
    try {
      const accounts = await window.electronAPI.listMailAccounts();
      set({ accounts, loading: false });

      // On startup, auto-select first account → first folder → first message
      if (accounts.length > 0 && !get().selectedAccountId) {
        const accountId = accounts[0].id;
        set({ selectedAccountId: accountId });
        await get().fetchFolders(accountId);
        const folders = get().folders[accountId] || [];
        if (folders.length > 0) {
          set({ selectedFolderId: folders[0].id });
          await get().fetchMessages({ accountId, folderId: folders[0].id });
          const messages = get().messages;
          if (messages.length > 0) {
            await get().selectMessage(messages[0].id);
          }
        }
      }
    } catch (e) {
      set({ error: String(e), loading: false });
    }
  },

  addAccount: async (config) => {
    set({ loading: true, error: null });
    try {
      const account = await window.electronAPI.addMailAccount(config);
      await get().fetchAccounts();
      // Auto-select the new account and trigger initial sync
      set({ selectedAccountId: account.id });
      get().syncAccount(account.id);
    } catch (e) {
      set({ error: String(e), loading: false });
    }
  },

  removeAccount: async (accountId) => {
    set({ loading: true, error: null });
    try {
      await window.electronAPI.removeMailAccount(accountId);
      set((s) => ({
        accounts: s.accounts.filter((a) => a.id !== accountId),
        selectedAccountId: s.selectedAccountId === accountId ? null : s.selectedAccountId,
        loading: false,
      }));
    } catch (e) {
      set({ error: String(e), loading: false });
    }
  },

  updateAccount: async (accountId, config) => {
    set({ loading: true, error: null });
    try {
      const updated = await window.electronAPI.updateMailAccount(accountId, config);
      set((s) => ({
        accounts: s.accounts.map((a) => a.id === accountId ? updated : a),
        loading: false,
      }));
    } catch (e) {
      set({ error: String(e), loading: false });
    }
  },

  fetchFolders: async (accountId) => {
    try {
      const folders = await window.electronAPI.listMailFolders(accountId);
      set((s) => ({ folders: { ...s.folders, [accountId]: folders } }));
    } catch (e) {
      set({ error: String(e) });
    }
  },

  fetchMessages: async (query) => {
    set({ loading: true, error: null });
    try {
      const result = await window.electronAPI.listMailMessages(query);
      set((s) => ({
        messages: result.items,
        totalMessages: result.total,
        loading: false,
        selectedMessage: result.items.length > 0 ? s.selectedMessage : null,
      }));
    } catch (e) {
      set({ error: String(e), loading: false });
    }
  },

  selectMessage: async (messageId) => {
    try {
      const msg = await window.electronAPI.getMailMessage(messageId);
      set({ selectedMessage: msg });
    } catch (e) {
      set({ error: String(e) });
    }
  },

  sendMessage: async (options) => {
    try {
      return await window.electronAPI.sendMail(options);
    } catch (e) {
      return { sent: false, error: String(e) };
    }
  },

  syncAccount: async (accountId) => {
    if (get().syncing.has(accountId)) return;
    set((s) => ({ syncing: new Set(s.syncing).add(accountId) }));
    try {
      await window.electronAPI.syncMailAccount(accountId);
      await get().fetchFolders(accountId);

      // Auto-select first folder and first message
      const folders = get().folders[accountId] || [];
      const firstFolder = folders.length > 0 ? folders[0] : null;
      if (firstFolder) {
        set({ selectedFolderId: firstFolder.id });
        await get().fetchMessages({ accountId, folderId: firstFolder.id });
        const messages = get().messages;
        if (messages.length > 0) {
          await get().selectMessage(messages[0].id);
        }
      }
    } catch (e) {
      set({ error: String(e) });
    } finally {
      set((s) => {
        const next = new Set(s.syncing);
        next.delete(accountId);
        return { syncing: next };
      });
    }
  },

  archiveMessages: async (accountId, messageIds) => {
    try {
      await window.electronAPI.archiveMailMessages(accountId, messageIds);
      set((s) => ({
        messages: s.messages.filter((m) => !messageIds.includes(m.id)),
        totalMessages: s.totalMessages - messageIds.length,
        selectedMessage: s.selectedMessage && messageIds.includes(s.selectedMessage.id) ? null : s.selectedMessage,
      }));
    } catch (e) {
      set({ error: String(e) });
    }
  },

  deleteMessages: async (accountId, messageIds) => {
    try {
      await window.electronAPI.deleteMailMessages(accountId, messageIds);
      set((s) => ({
        messages: s.messages.filter((m) => !messageIds.includes(m.id)),
        totalMessages: s.totalMessages - messageIds.length,
        selectedMessage: s.selectedMessage && messageIds.includes(s.selectedMessage.id) ? null : s.selectedMessage,
      }));
    } catch (e) {
      set({ error: String(e) });
    }
  },

  markRead: async (accountId, messageIds, isRead) => {
    try {
      await window.electronAPI.markMailRead(accountId, messageIds, isRead);
      set((s) => ({
        messages: s.messages.map((m) =>
          messageIds.includes(m.id) ? { ...m, flags: isRead ? m.flags + ' \\Seen' : m.flags.replace(/\\Seen/g, '') } : m
        ),
      }));
    } catch (e) {
      set({ error: String(e) });
    }
  },

  coldStore: async (accountId, folderPath, granularity) => {
    set((s) => ({ syncing: new Set(s.syncing).add(accountId) }));
    try {
      await window.electronAPI.coldStoreMail(accountId, folderPath, granularity);
    } catch (e) {
      set({ error: String(e) });
    } finally {
      set((s) => {
        const next = new Set(s.syncing);
        next.delete(accountId);
        return { syncing: next };
      });
    }
  },

  coldSearch: async (accountId, search, limit) => {
    try {
      const results = await window.electronAPI.coldQueryMail(accountId, search, limit);
      set({ searchResults: results });
    } catch (e) {
      set({ error: String(e) });
    }
  },

  fetchColdStats: async (accountId) => {
    try {
      const stats = await window.electronAPI.coldCountMail(accountId);
      set((s) => ({ coldStats: { ...s.coldStats, [accountId]: stats } }));
    } catch (e) {
      set({ error: String(e) });
    }
  },

  fetchColdFiles: async (accountId) => {
    try {
      const files = await window.electronAPI.coldFileListMail(accountId);
      set((s) => ({ coldFiles: { ...s.coldFiles, [accountId]: files } }));
    } catch (e) {
      set({ error: String(e) });
    }
  },

  deleteColdFile: async (accountId, fileName) => {
    try {
      await window.electronAPI.coldFileDeleteMail(accountId, fileName);
      set((s) => ({
        coldFiles: { ...s.coldFiles, [accountId]: (s.coldFiles[accountId] || []).filter((f) => f.fileName !== fileName) },
      }));
    } catch (e) {
      set({ error: String(e) });
    }
  },

  backupColdFile: async (accountId, fileName, targetPath) => {
    try {
      await window.electronAPI.coldFileBackupMail(accountId, fileName, targetPath);
    } catch (e) {
      set({ error: String(e) });
    }
  },

  restoreColdFile: async (accountId, filePath) => {
    try {
      await window.electronAPI.coldFileRestoreMail(accountId, filePath);
      await get().fetchColdFiles(accountId);
    } catch (e) {
      set({ error: String(e) });
    }
  },

  searchMail: async (query, accountIds) => {
    set({ loading: true });
    try {
      const results = await window.electronAPI.searchMail(query, accountIds);
      set({ searchResults: results, loading: false });
    } catch (e) {
      set({ error: String(e), loading: false });
    }
  },

  fetchStats: async (accountId) => {
    try {
      const stats = await window.electronAPI.getMailStats(accountId);
      set({ mailStats: stats });
    } catch (e) {
      set({ error: String(e) });
    }
  },

  resetData: async (accountId) => {
    await window.electronAPI.resetMailData(accountId);
    set({ messages: [], totalMessages: 0, selectedMessage: null, syncProgress: null, searchResults: [], coldStats: {}, coldFiles: {} });
  },

  selectAccount: async (accountId) => {
    set({ selectedAccountId: accountId, selectedMessage: null, selectedFolderId: null, messages: [], totalMessages: 0 });
    await get().fetchFolders(accountId);
    const folders = get().folders[accountId] || [];
    if (folders.length > 0) {
      set({ selectedFolderId: folders[0].id });
      await get().fetchMessages({ accountId, folderId: folders[0].id });
      const messages = get().messages;
      if (messages.length > 0) {
        await get().selectMessage(messages[0].id);
      }
    }
  },

  selectFolder: async (accountId, folderId) => {
    set({ selectedFolderId: folderId, selectedMessage: null, messages: [], totalMessages: 0 });
    await get().fetchMessages({ accountId, folderId });
    const messages = get().messages;
    if (messages.length > 0) {
      await get().selectMessage(messages[0].id);
    }
  },

  initPushListeners: () => {
    const cleanup1 = window.electronAPI.onMailSyncProgress((progress) => {
      set({ syncProgress: progress });
    });

    const cleanup2 = window.electronAPI.onNewMail((message) => {
      set((s) => ({ messages: [message, ...s.messages], totalMessages: s.totalMessages + 1 }));
    });

    return () => {
      cleanup1();
      cleanup2();
    };
  },
}));
