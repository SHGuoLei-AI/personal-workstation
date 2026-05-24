import { useMailStore } from '../../stores/mail-store';

export function MailSyncIndicator() {
  const syncProgress = useMailStore((s) => s.syncProgress);

  if (!syncProgress) return null;

  const phaseLabel: Record<string, string> = {
    'folder-list': '获取文件夹列表...',
    'headers': '获取邮件头...',
    'fetch-body': '拉取正文中...',
    'body-done': '正文拉取完成',
    'syncing': '同步中...',
    'complete': '同步完成',
  };
  const label = phaseLabel[syncProgress.phase] || syncProgress.phase;

  const progressText = syncProgress.phase === 'headers'
    ? `已获取 ${syncProgress.current} 封`
    : `(${syncProgress.current}/${syncProgress.total})`;

  const showBar = syncProgress.phase === 'fetch-body';

  return (
    <div className="shrink-0 px-4 py-1.5 bg-[var(--color-accent)] text-white text-xs flex items-center justify-between">
      <span>{label} {progressText}</span>
      {showBar && (
        <div className="w-24 h-1 bg-white/30 rounded-full overflow-hidden">
          <div
            className="h-full bg-white rounded-full transition-all"
            style={{ width: `${syncProgress.total > 0 ? (syncProgress.current / syncProgress.total) * 100 : 0}%` }}
          />
        </div>
      )}
    </div>
  );
}
