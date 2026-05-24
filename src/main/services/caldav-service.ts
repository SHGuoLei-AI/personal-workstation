import { CalDAVClient } from 'ts-caldav';
import { getSettings } from './settings-service';
import type { ScheduleEvent } from '../../shared/types';

interface CalDavRef {
  uid: string;
  href: string;
  etag: string;
  calendarUrl: string;
}

export class CalDavService {
  private client: CalDAVClient | null = null;
  private calendarUrl: string | null = null;
  private refMap = new Map<number, CalDavRef>();
  private nextId = 1;

  private async getClient(): Promise<{ client: CalDAVClient; calendarUrl: string }> {
    const s = getSettings();
    if (!s.caldavUrl || !s.caldavUser) {
      throw new Error('CalDAV 服务器未配置');
    }

    if (this.client && this.calendarUrl) {
      return { client: this.client, calendarUrl: this.calendarUrl };
    }

    this.client = await CalDAVClient.create({
      baseUrl: s.caldavUrl,
      auth: { type: 'basic', username: s.caldavUser, password: s.caldavPass },
    });

    // Find the first calendar that supports VEVENT
    const cals = await this.client.getCalendars();
    const veventCal = cals.find((c) => c.supportedComponents.includes('VEVENT'));
    if (!veventCal) {
      throw new Error('找不到支持 VEVENT 的日历');
    }
    this.calendarUrl = veventCal.url;
    return { client: this.client, calendarUrl: this.calendarUrl };
  }

  async checkConnection(): Promise<boolean> {
    try {
      const s = getSettings();
      if (!s.caldavUrl || !s.caldavUser) return false;
      await this.getClient();
      return true;
    } catch {
      return false;
    }
  }

  resetCache(): void {
    this.client = null;
    this.calendarUrl = null;
    this.refMap.clear();
    this.nextId = 1;
  }

  async fetchEvents(from?: string, to?: string): Promise<ScheduleEvent[]> {
    const { client, calendarUrl } = await this.getClient();
    const calEvents = await client.getEvents(calendarUrl, {
      start: from ? new Date(from) : undefined,
      end: to ? new Date(to) : undefined,
      all: !from && !to,
    });

    this.refMap.clear();
    this.nextId = 1;

    return calEvents.map((ce) => {
      const id = this.nextId++;
      this.refMap.set(id, {
        uid: ce.uid,
        href: ce.href,
        etag: ce.etag,
        calendarUrl,
      });

      return {
        id,
        title: ce.summary,
        description: ce.description || '',
        event_date: ce.start.toISOString().slice(0, 10),
        event_time: ce.wholeDay ? '' : ce.start.toISOString().slice(11, 16),
        start_datetime: ce.start.toISOString(),
        end_datetime: ce.end.toISOString(),
        all_day: ce.wholeDay || false,
        location: ce.location || '',
        color: '#6366f1',
        completed: false,
        created_at: '',
        updated_at: '',
      };
    });
  }

  async createEvent(data: Partial<ScheduleEvent>): Promise<ScheduleEvent> {
    const { client, calendarUrl } = await this.getClient();
    const start = data.start_datetime ? new Date(data.start_datetime) : new Date();
    const end = data.end_datetime ? new Date(data.end_datetime) : new Date(start.getTime() + 3600000);

    const result = await client.createEvent(calendarUrl, {
      summary: data.title || '',
      start,
      end,
      wholeDay: data.all_day || false,
      description: data.description || '',
      location: data.location || '',
      customFields: { 'x-completed': data.completed ? '1' : '0' },
    });

    const id = this.nextId++;
    this.refMap.set(id, {
      uid: result.uid,
      href: result.href,
      etag: result.etag,
      calendarUrl,
    });

    return {
      id,
      title: data.title || '',
      description: data.description || '',
      event_date: start.toISOString().slice(0, 10),
      event_time: data.all_day ? '' : start.toISOString().slice(11, 16),
      start_datetime: start.toISOString(),
      end_datetime: end.toISOString(),
      all_day: data.all_day || false,
      location: data.location || '',
      color: data.color || '#6366f1',
      completed: data.completed || false,
      created_at: new Date().toISOString(),
      updated_at: new Date().toISOString(),
    };
  }

  async updateEvent(id: number, data: Partial<ScheduleEvent>): Promise<void> {
    const ref = this.refMap.get(id);
    if (!ref) throw new Error(`找不到事件: ${id}`);

    const { client } = await this.getClient();
    const start = data.start_datetime ? new Date(data.start_datetime) : new Date();
    const end = data.end_datetime ? new Date(data.end_datetime) : new Date(start.getTime() + 3600000);

    const result = await client.updateEvent(ref.calendarUrl, {
      uid: ref.uid,
      href: ref.href,
      etag: ref.etag,
      summary: data.title || '',
      start,
      end,
      wholeDay: data.all_day || false,
      description: data.description || '',
      location: data.location || '',
    });

    // Update the etag for next update
    ref.etag = result.etag;
    this.refMap.set(id, ref);
  }

  async deleteEvent(id: number): Promise<void> {
    const ref = this.refMap.get(id);
    if (!ref) throw new Error(`找不到事件: ${id}`);

    const { client } = await this.getClient();
    await client.deleteEvent(ref.calendarUrl, ref.uid, ref.etag);
    this.refMap.delete(id);
  }
}

export const caldavService = new CalDavService();
