import * as electron from 'electron';
import { IPC } from '../../shared/ipc-channels';
import { caldavService } from '../services/caldav-service';

export function registerCalendarHandlers() {
  electron.ipcMain.handle(IPC.CALENDAR_GET_EVENTS, async (_e, dateFrom?: string, dateTo?: string) => {
    return caldavService.fetchEvents(dateFrom, dateTo);
  });

  electron.ipcMain.handle(IPC.CALENDAR_CREATE_EVENT, async (_e, data) => {
    return caldavService.createEvent(data);
  });

  electron.ipcMain.handle(IPC.CALENDAR_UPDATE_EVENT, async (_e, id, data) => {
    return caldavService.updateEvent(id, data);
  });

  electron.ipcMain.handle(IPC.CALENDAR_DELETE_EVENT, async (_e, id) => {
    return caldavService.deleteEvent(id);
  });
}
