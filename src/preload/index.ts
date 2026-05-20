import * as electron from 'electron';
import { IPC } from '../shared/ipc-channels';
import type {
  ScheduleEvent, WishlistItem, BankCard,
  AgentSession, AgentChunk, ServiceState,
} from '../shared/types';

const api = {
  // App
  ping: () => electron.ipcRenderer.invoke(IPC.APP_PING),
  getServiceStatus: () => electron.ipcRenderer.invoke(IPC.APP_SERVICE_STATUS) as Promise<ServiceState>,
  onServiceStatus: (cb: (status: ServiceState) => void) => {
    const listener = (_e: electron.IpcRendererEvent, data: ServiceState) => cb(data);
    electron.ipcRenderer.on(IPC.APP_SERVICE_STATUS, listener);
    return () => electron.ipcRenderer.removeListener(IPC.APP_SERVICE_STATUS, listener);
  },

  // Schedule
  getSchedule: (dateFrom?: string, dateTo?: string) =>
    electron.ipcRenderer.invoke(IPC.PA_GET_SCHEDULE, dateFrom, dateTo) as Promise<{ items: ScheduleEvent[]; total: number }>,
  createSchedule: (data: Partial<ScheduleEvent>) =>
    electron.ipcRenderer.invoke(IPC.PA_CREATE_SCHEDULE, data) as Promise<ScheduleEvent>,
  updateSchedule: (id: number, data: Partial<ScheduleEvent>) =>
    electron.ipcRenderer.invoke(IPC.PA_UPDATE_SCHEDULE, id, data) as Promise<ScheduleEvent>,
  deleteSchedule: (id: number) =>
    electron.ipcRenderer.invoke(IPC.PA_DELETE_SCHEDULE, id) as Promise<{ deleted: boolean }>,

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

  // Bridge
  bridgeSend: (to: string, message: string) =>
    electron.ipcRenderer.invoke(IPC.BRIDGE_SEND, to, message) as Promise<{ taskId: string }>,
  bridgeCheck: () =>
    electron.ipcRenderer.invoke(IPC.BRIDGE_CHECK) as Promise<{ tasks: unknown[] }>,
  bridgeReply: (taskId: string, result: string) =>
    electron.ipcRenderer.invoke(IPC.BRIDGE_REPLY, taskId, result),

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
