import { useEffect, useRef } from 'react';
import { useMailStore } from '../../stores/mail-store';
import { useCalendarStore } from '../../stores/calendar-store';
import { usePaStore } from '../../stores/pa-store';

export function AutoRefresh() {
  const paTimerRef = useRef<ReturnType<typeof setInterval> | null>(null);
  const calTimerRef = useRef<ReturnType<typeof setInterval> | null>(null);
  const mailTimersRef = useRef<Map<string, ReturnType<typeof setInterval>>>(new Map());

  // Setup PA + Calendar auto-refresh on mount
  useEffect(() => {
    let paTimer: ReturnType<typeof setInterval> | null = null;
    let calTimer: ReturnType<typeof setInterval> | null = null;

    window.electronAPI.getSettings().then((s) => {
      const paInterval = s.paRefreshInterval || 0;
      const calInterval = s.calendarRefreshInterval || 0;

      if (paInterval > 0) {
        paTimer = setInterval(() => {
          usePaStore.getState().fetchWishlist();
          usePaStore.getState().fetchCards();
        }, paInterval * 1000);
        paTimerRef.current = paTimer;
      }

      if (calInterval > 0) {
        calTimer = setInterval(() => {
          useCalendarStore.getState().fetchEvents();
        }, calInterval * 1000);
        calTimerRef.current = calTimer;
      }
    });

    return () => {
      if (paTimer) clearInterval(paTimer);
      if (calTimer) clearInterval(calTimer);
    };
  }, []);

  // Mail auto-refresh: watch accounts list and set up per-account timers
  useEffect(() => {
    const checkAccounts = () => {
      const accounts = useMailStore.getState().accounts;
      const timers = mailTimersRef.current;
      const currentIds = new Set(accounts.map((a) => a.id));

      // Remove stale timers
      for (const [id, timer] of timers) {
        if (!currentIds.has(id)) {
          clearInterval(timer);
          timers.delete(id);
        }
      }

      // Add new timers
      for (const acc of accounts) {
        if (acc.refreshInterval > 0 && !timers.has(acc.id)) {
          const timer = setInterval(() => {
            useMailStore.getState().syncAccount(acc.id);
          }, acc.refreshInterval * 1000);
          timers.set(acc.id, timer);
        }
      }
    };

    checkAccounts();

    // Poll account list periodically for changes
    const pollTimer = setInterval(checkAccounts, 10000);

    return () => {
      clearInterval(pollTimer);
      for (const timer of mailTimersRef.current.values()) {
        clearInterval(timer);
      }
      mailTimersRef.current.clear();
    };
  }, []);

  return null;
}
