import { useRef, useEffect } from 'react';
import { useAppStore } from '../../stores/app-store';
import { useMailStore } from '../../stores/mail-store';
import { usePaStore } from '../../stores/pa-store';
import { useCalendarStore } from '../../stores/calendar-store';

const dotColors: Record<string, string> = {
  running: 'bg-green-400',
  starting: 'bg-yellow-400 animate-pulse',
  stopped: 'bg-gray-500',
  error: 'bg-red-400',
};

function ServiceDot({ label, status }: { label: string; status: string }) {
  return (
    <span className="flex items-center gap-1">
      <span className={`w-1.5 h-1.5 rounded-full ${dotColors[status] || 'bg-gray-500'}`} />
      <span className="text-[var(--color-text-muted)]">{label}</span>
    </span>
  );
}

export function StatusBar() {
  const serviceStatus = useAppStore((s) => s.serviceStatus);
  const refreshServiceStatus = useAppStore((s) => s.refreshServiceStatus);
  const syncProgress = useMailStore((s) => s.syncProgress);
  const accounts = useMailStore((s) => s.accounts);
  const mailSyncing = useMailStore((s) => s.syncing.size > 0);
  const paLoading = usePaStore((s) => s.loading);
  const calendarLoading = useCalendarStore((s) => s.loading);

  // Periodic health check poll
  useEffect(() => {
    refreshServiceStatus();
    const timer = setInterval(refreshServiceStatus, 30000);
    return () => clearInterval(timer);
  }, []);

  const hasMailProgress = syncProgress && syncProgress.phase !== 'complete' && syncProgress.phase !== 'body-done';
  const mailBusy = hasMailProgress || mailSyncing;

  // Alternate yellow/green on each server round-trip while busy
  const tickRef = useRef(0);
  useEffect(() => { if (mailBusy) tickRef.current++; }, [syncProgress, mailSyncing]);
  const emailStatus = mailBusy ? (tickRef.current % 2 === 0 ? 'running' : 'starting') : serviceStatus.email;

  // Calendar: yellow while loading, otherwise from health check
  const calendarStatus = calendarLoading ? 'starting' : serviceStatus.calendar;

  // PA: yellow while loading, otherwise from health check
  const paStatus = paLoading ? 'starting' : serviceStatus.pa;

  const accountName = syncProgress
    ? (accounts.find((a) => a.id === syncProgress.accountId)?.name || '')
    : '';

  let progressText = '';
  let progressCurrent = 0;
  let progressTotal = 0;
  let showBar = false;

  if (hasMailProgress) {
    const p = syncProgress!;
    const prefix = accountName ? `${accountName}: ` : '';
    if (p.phase === 'headers') {
      progressText = `${prefix}获取邮件头 ${p.current}/${p.total}`;
      progressCurrent = p.current;
      progressTotal = p.total;
      showBar = p.total > 0;
    } else if (p.phase === 'fetch-body') {
      progressText = `${prefix}拉取正文中... ${p.current}/${p.total}`;
      progressCurrent = p.current;
      progressTotal = p.total;
      showBar = true;
    } else if (p.phase === 'folder-list') {
      progressText = `${prefix}获取文件夹列表...`;
    }
  } else if (mailSyncing) {
    progressText = '邮件同步中...';
  } else if (paLoading) {
    progressText = 'PA 同步中...';
  } else if (calendarLoading) {
    progressText = '日历同步中...';
  }

  return (
    <div className="shrink-0 h-6 px-3 bg-[var(--color-panel)] border-t border-[var(--color-border)] flex items-center gap-3 text-[11px] select-none">
      <div className="flex items-center gap-2 shrink-0">
        <ServiceDot label="邮件" status={emailStatus} />
        <span className="text-[var(--color-border)]">|</span>
        <ServiceDot label="日历" status={calendarStatus} />
        <span className="text-[var(--color-border)]">|</span>
        <ServiceDot label="PA" status={paStatus} />
      </div>

      {(showBar || mailSyncing || paLoading || calendarLoading) && (
        <div className="flex items-center gap-2 flex-1 min-w-0">
          <span className="text-[var(--color-text-muted)] truncate">{progressText}</span>
          {showBar && (
            <div className="w-28 h-1 bg-[var(--color-border)] rounded-full overflow-hidden shrink-0">
              <div
                className="h-full bg-[var(--color-accent)] rounded-full transition-all duration-300"
                style={{ width: `${progressTotal > 0 ? (progressCurrent / progressTotal) * 100 : 0}%` }}
              />
            </div>
          )}
        </div>
      )}

    </div>
  );
}
