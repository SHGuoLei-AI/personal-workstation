import { create } from 'zustand';
import type { ScheduleEvent } from '../../shared/types';

interface CalendarState {
  events: ScheduleEvent[];
  loading: boolean;
  error: string | null;

  fetchEvents: (from?: string, to?: string) => Promise<void>;
  createEvent: (data: Partial<ScheduleEvent>) => Promise<ScheduleEvent>;
  updateEvent: (id: number, data: Partial<ScheduleEvent>) => Promise<void>;
  deleteEvent: (id: number) => Promise<void>;
}

export const useCalendarStore = create<CalendarState>((set) => ({
  events: [],
  loading: false,
  error: null,

  fetchEvents: async (from, to) => {
    set({ loading: true, error: null });
    try {
      const events = await window.electronAPI.getCalendarEvents(from, to);
      set({ events, loading: false });
    } catch (e) {
      set({ error: String(e), loading: false });
    }
  },

  createEvent: async (data) => {
    const item = await window.electronAPI.createCalendarEvent(data);
    set((s) => ({ events: [...s.events, item] }));
    return item;
  },

  updateEvent: async (id, data) => {
    await window.electronAPI.updateCalendarEvent(id, data);
    set((s) => ({ events: s.events.map((e) => (e.id === id ? { ...e, ...data } : e)) }));
  },

  deleteEvent: async (id) => {
    await window.electronAPI.deleteCalendarEvent(id);
    set((s) => ({ events: s.events.filter((e) => e.id !== id) }));
  },
}));
