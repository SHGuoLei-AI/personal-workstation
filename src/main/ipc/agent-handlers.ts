import * as electron from 'electron';
import { IPC } from '../../shared/ipc-channels';

// Stub handlers for Phase 3 Wendy integration
export function registerAgentHandlers() {
  electron.ipcMain.handle(IPC.AGENT_START_SESSION, async () => {
    // Phase 3: spawn Wendy ACP and create session
    return 'stub-session-id';
  });

  electron.ipcMain.handle(IPC.AGENT_SEND_MESSAGE, async (_e, sessionId: string, message: string) => {
    // Phase 3: send message to Wendy via ACP
    return { accepted: true };
  });

  electron.ipcMain.handle(IPC.AGENT_LIST_SESSIONS, async () => {
    return [];
  });
}
