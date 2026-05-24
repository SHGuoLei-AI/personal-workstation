import { ipcMain } from 'electron';
import { IPC } from '../../shared/ipc-channels';
import { getSettings } from '../services/settings-service';
import { caldavService } from '../services/caldav-service';
import type { ServiceStatus } from '../../shared/types';

interface HealthResult {
  email: ServiceStatus;
  wendy: ServiceStatus;
  pa: ServiceStatus;
  calendar: ServiceStatus;
}

async function checkEmailHealth(): Promise<ServiceStatus> {
  const { MailService } = await import('../services/mail-service');
  try {
    const service = (MailService as any).getInstance();
    const accounts = service.listAccounts();
    if (accounts.length === 0) return 'stopped';
    // If we have accounts configured, email service is running
    return 'running';
  } catch {
    return 'stopped';
  }
}

async function checkPaHealth(): Promise<ServiceStatus> {
  const settings = getSettings();
  const baseUrl = settings.paUrl || 'http://localhost:8090';
  try {
    const controller = new AbortController();
    const timeout = setTimeout(() => controller.abort(), 3000);
    const res = await fetch(`${baseUrl}/api/schedule`, { signal: controller.signal });
    clearTimeout(timeout);
    return res.ok ? 'running' : 'error';
  } catch {
    return 'error';
  }
}

async function checkCalendarHealth(): Promise<ServiceStatus> {
  const settings = getSettings();
  if (!settings.caldavUrl) return 'stopped';
  try {
    const ok = await caldavService.checkConnection();
    return ok ? 'running' : 'error';
  } catch {
    return 'error';
  }
}

async function getHealth(): Promise<HealthResult> {
  try {
    const [email, pa, calendar] = await Promise.all([
      checkEmailHealth(),
      checkPaHealth(),
      checkCalendarHealth(),
    ]);
    return { email, pa, calendar, wendy: 'stopped' };
  } catch {
    return { email: 'error', pa: 'error', calendar: 'error', wendy: 'stopped' };
  }
}

export function registerHealthHandlers() {
  ipcMain.handle(IPC.APP_SERVICE_STATUS, async (): Promise<HealthResult> => {
    return getHealth();
  });

  ipcMain.handle(IPC.APP_CHECK_SERVICE_HEALTH, async (): Promise<HealthResult> => {
    return getHealth();
  });
}
