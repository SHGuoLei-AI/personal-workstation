import { ipcMain, BrowserWindow } from 'electron';
import { IPC } from '../../shared/ipc-channels';
import { MailService } from '../services/mail-service';
import type {
  MailAccountConfig,
  MailQuery,
  MailSyncProgress,
  ColdStoreGranularity,
} from '../../shared/types';

let mailService: MailService | null = null;

export function initMailService(dbPath?: string): MailService {
  mailService = MailService.getInstance(dbPath);
  return mailService;
}

function getService(): MailService {
  if (!mailService) throw new Error('MailService not initialized');
  return mailService;
}

export function registerMailHandlers(): void {
  const service = () => getService();

  // ── Accounts ──

  ipcMain.handle(IPC.MAIL_ADD_ACCOUNT, async (_e, config: MailAccountConfig) => {
    return service().addAccount(config);
  });

  ipcMain.handle(IPC.MAIL_REMOVE_ACCOUNT, async (_e, accountId: string) => {
    service().removeAccount(accountId);
    return { deleted: true };
  });

  ipcMain.handle(IPC.MAIL_UPDATE_ACCOUNT, async (_e, accountId: string, config: Partial<MailAccountConfig>) => {
    return service().updateAccount(accountId, config);
  });

  ipcMain.handle(IPC.MAIL_LIST_ACCOUNTS, async () => {
    return service().listAccounts();
  });

  // ── Folders ──

  ipcMain.handle(IPC.MAIL_LIST_FOLDERS, async (_e, accountId: string) => {
    return service().getFolders(accountId);
  });

  // ── Messages ──

  ipcMain.handle(IPC.MAIL_LIST_MESSAGES, async (_e, query: MailQuery) => {
    return service().listMessages(query);
  });

  ipcMain.handle(IPC.MAIL_GET_MESSAGE, async (_e, messageId: string) => {
    return service().getMessage(messageId);
  });

  // ── Send ──

  ipcMain.handle(IPC.MAIL_SEND, async (_e, options: { accountId: string; to: string; subject: string; body: string; cc?: string }) => {
    return service().sendMessage(options);
  });

  // ── Sync ──

  ipcMain.handle(IPC.MAIL_SYNC_ACCOUNT, async (e, accountId: string) => {
    const win = BrowserWindow.fromWebContents(e.sender);
    const onProgress = (p: MailSyncProgress) => {
      win?.webContents.send(IPC.MAIL_SYNC_PROGRESS, p);
    };
    return service().syncAccount(accountId, onProgress);
  });

  // ── Actions ──

  ipcMain.handle(IPC.MAIL_ARCHIVE_MESSAGES, async (_e, accountId: string, messageIds: string[]) => {
    return service().archiveMessages(accountId, messageIds);
  });

  ipcMain.handle(IPC.MAIL_DELETE_MESSAGES, async (_e, accountId: string, messageIds: string[]) => {
    return service().deleteMessages(accountId, messageIds);
  });

  ipcMain.handle(IPC.MAIL_MARK_READ, async (_e, accountId: string, messageIds: string[], isRead: boolean) => {
    return service().markRead(accountId, messageIds, isRead);
  });

  // ── Stats ──

  ipcMain.handle(IPC.MAIL_GET_STATS, async (_e, accountId?: string) => {
    return service().getStats(accountId);
  });

  // ── Search ──

  ipcMain.handle(IPC.MAIL_SEARCH, async (_e, query: string, accountIds?: string[]) => {
    return service().searchMessages(query, accountIds);
  });

  // ── Cold store ──

  ipcMain.handle(IPC.MAIL_COLD_STORE, async (e, accountId: string, folderPath: string, granularity: string) => {
    const win = BrowserWindow.fromWebContents(e.sender);
    const onProgress = (p: MailSyncProgress) => {
      win?.webContents.send(IPC.MAIL_SYNC_PROGRESS, p);
    };
    return service().coldIngest(accountId, folderPath, granularity as ColdStoreGranularity, onProgress);
  });

  ipcMain.handle(IPC.MAIL_COLD_QUERY, async (_e, accountId: string, search?: string, limit?: number) => {
    return service().coldQuery(accountId, search, limit);
  });

  ipcMain.handle(IPC.MAIL_COLD_COUNT, async (_e, accountId: string) => {
    return service().coldCount(accountId);
  });

  ipcMain.handle(IPC.MAIL_COLD_FILE_LIST, async (_e, accountId: string) => {
    return service().coldFileList(accountId);
  });

  ipcMain.handle(IPC.MAIL_COLD_FILE_DELETE, async (_e, accountId: string, fileName: string) => {
    service().coldFileDelete(accountId, fileName);
    return { deleted: true };
  });

  ipcMain.handle(IPC.MAIL_COLD_FILE_BACKUP, async (_e, accountId: string, fileName: string, targetPath: string) => {
    service().coldFileBackup(accountId, fileName, targetPath);
    return { backedUp: true };
  });

  ipcMain.handle(IPC.MAIL_COLD_FILE_RESTORE, async (_e, accountId: string, filePath: string) => {
    return service().coldFileRestore(accountId, filePath);
  });

  ipcMain.handle(IPC.MAIL_COLD_FILE_STATS, async (_e, filePath: string) => {
    return service().coldFileStats(filePath);
  });

  // ── Push events ──

  // Reserved: MAIL_NEW_MAIL (future push for real-time new mail notifications)

  ipcMain.handle(IPC.MAIL_RESET_DATA, async (_e, accountId: string) => {
    service().resetData(accountId);
    return { reset: true };
  });
}
