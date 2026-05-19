import * as electron from 'electron';
import { IPC } from '../../shared/ipc-channels';

const BRIDGE_URL = 'https://bridge.helix-peak.com';
const BRIDGE_TOKEN = 'hermes-bridge-shared-secret-change-me';

async function bridgeFetch(method: string, path: string, body?: unknown) {
  const res = await fetch(`${BRIDGE_URL}${path}`, {
    method,
    headers: {
      'Authorization': `Bearer ${BRIDGE_TOKEN}`,
      'Content-Type': 'application/json',
    },
    body: body ? JSON.stringify(body) : undefined,
  });
  if (!res.ok) {
    throw new Error(`Bridge API error: ${res.status}`);
  }
  return res.json();
}

export function registerBridgeHandlers() {
  electron.ipcMain.handle(IPC.BRIDGE_SEND, async (_e, to: string, message: string) => {
    const result = await bridgeFetch('POST', '/task', {
      from: 'claude-code',
      to,
      message,
    });
    return { taskId: result.id };
  });

  electron.ipcMain.handle(IPC.BRIDGE_CHECK, async () => {
    const result = await bridgeFetch('GET', '/tasks/for-claude-code');
    return { tasks: result.tasks || [] };
  });

  electron.ipcMain.handle(IPC.BRIDGE_REPLY, async (_e, taskId: string, result: string) => {
    await bridgeFetch('POST', `/task/${taskId}/result`, { result });
    return { ok: true };
  });
}
