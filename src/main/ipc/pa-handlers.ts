import * as electron from 'electron';
import { IPC } from '../../shared/ipc-channels';
import { getSettings } from '../services/settings-service';

function getPaBaseUrl(): string {
  const url = getSettings().paUrl;
  return url || 'http://localhost:8090';
}

async function paFetch(method: string, path: string, body?: unknown) {
  const base = getPaBaseUrl();
  const res = await fetch(`${base}${path}`, {
    method,
    headers: body ? { 'Content-Type': 'application/json' } : {},
    body: body ? JSON.stringify(body) : undefined,
  });
  if (!res.ok) {
    throw new Error(`PA API error: ${res.status} ${res.statusText}`);
  }
  return res.json();
}

export function registerPaHandlers() {
  // Schedule
  electron.ipcMain.handle(IPC.PA_GET_SCHEDULE, async (_e, dateFrom?: string, dateTo?: string) => {
    const params = new URLSearchParams();
    if (dateFrom) params.set('date_from', dateFrom);
    if (dateTo) params.set('date_to', dateTo);
    return paFetch('GET', `/api/schedule?${params.toString()}`);
  });

  electron.ipcMain.handle(IPC.PA_CREATE_SCHEDULE, async (_e, data) =>
    paFetch('POST', '/api/schedule', data));

  electron.ipcMain.handle(IPC.PA_UPDATE_SCHEDULE, async (_e, id, data) =>
    paFetch('PUT', `/api/schedule/${id}`, data));

  electron.ipcMain.handle(IPC.PA_DELETE_SCHEDULE, async (_e, id) =>
    paFetch('DELETE', `/api/schedule/${id}`));

  // Wishlist
  electron.ipcMain.handle(IPC.PA_GET_WISHLIST, async (_e, status?: string) => {
    const params = status ? `?status=${encodeURIComponent(status)}` : '';
    return paFetch('GET', `/api/wishlist${params}`);
  });

  electron.ipcMain.handle(IPC.PA_CREATE_WISHLIST, async (_e, data) =>
    paFetch('POST', '/api/wishlist', data));

  electron.ipcMain.handle(IPC.PA_UPDATE_WISHLIST, async (_e, id, data) =>
    paFetch('PUT', `/api/wishlist/${id}`, data));

  electron.ipcMain.handle(IPC.PA_DELETE_WISHLIST, async (_e, id) =>
    paFetch('DELETE', `/api/wishlist/${id}`));

  // Cards
  electron.ipcMain.handle(IPC.PA_GET_CARDS, async (_e, cardCategory?: string, locationType?: string, sort?: string) => {
    const params = new URLSearchParams();
    if (cardCategory) params.set('card_category', cardCategory);
    if (locationType) params.set('location_type', locationType);
    if (sort) params.set('sort', sort);
    return paFetch('GET', `/api/cards?${params.toString()}`);
  });

  electron.ipcMain.handle(IPC.PA_GET_CARD, async (_e, id) =>
    paFetch('GET', `/api/cards/${id}`));

  electron.ipcMain.handle(IPC.PA_CREATE_CARD, async (_e, data) =>
    paFetch('POST', '/api/cards', data));

  electron.ipcMain.handle(IPC.PA_UPDATE_CARD, async (_e, id, data) =>
    paFetch('PUT', `/api/cards/${id}`, data));

  electron.ipcMain.handle(IPC.PA_DELETE_CARD, async (_e, id) =>
    paFetch('DELETE', `/api/cards/${id}`));
}
