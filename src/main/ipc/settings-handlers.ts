import { ipcMain } from 'electron';
import { IPC } from '../../shared/ipc-channels';
import { getSettings, updateSettings, AppSettings } from '../services/settings-service';

export function registerSettingsHandlers() {
  ipcMain.handle(IPC.SETTINGS_GET, async () => {
    return getSettings();
  });

  ipcMain.handle(IPC.SETTINGS_SET, async (_e, patch: Record<string, unknown>) => {
    return updateSettings(patch as Partial<AppSettings>);
  });
}
