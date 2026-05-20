import * as electron from 'electron';
import { IPC } from '../../shared/ipc-channels';
import { MAIL_TOOLS, executeMailTool, executeConfirmedTool } from '../services/mail-tools';
import { MailService } from '../services/mail-service';

export function registerAgentHandlers() {
  // Phase 3: Wendy ACP integration (stubs preserved below)
  electron.ipcMain.handle(IPC.AGENT_START_SESSION, async () => {
    return 'stub-session-id';
  });

  electron.ipcMain.handle(IPC.AGENT_SEND_MESSAGE, async (_e, sessionId: string, message: string) => {
    return { accepted: true };
  });

  electron.ipcMain.handle(IPC.AGENT_LIST_SESSIONS, async () => {
    return [];
  });

  // ── Mail tools (Phase 2E) ──

  electron.ipcMain.handle(IPC.AGENT_TOOL_LIST, async () => {
    return MAIL_TOOLS;
  });

  electron.ipcMain.handle(IPC.AGENT_TOOL_CALL, async (_e, name: string, args: Record<string, unknown>) => {
    const result = executeMailTool(name, args);

    // For async send_mail, handle specially
    if (name === 'send_mail' && !result.needsConfirm) {
      return result;
    }

    // For send_mail that needs confirm, return the confirm request without executing
    if (name === 'send_mail' && result.needsConfirm) {
      return result;
    }

    // For archive/delete that need confirm, return confirm request
    if (result.needsConfirm) {
      return result;
    }

    return result;
  });

  electron.ipcMain.handle(IPC.AGENT_TOOL_CONFIRM, async (_e, name: string, args: Record<string, unknown>) => {
    if (name === 'send_mail') {
      const svc = MailService.getInstance();
      const result = await svc.sendMessage({
        accountId: args.accountId as string,
        to: args.to as string,
        subject: args.subject as string,
        body: args.body as string,
        cc: args.cc as string | undefined,
      });
      return { success: result.sent, data: result, error: result.error };
    }

    return executeConfirmedTool(name, args);
  });
}
