import { useState } from 'react';
import { RefreshCw, Archive, RotateCcw, Settings, PenLine } from 'lucide-react';
import { useMailStore } from '../../stores/mail-store';
import { MailAccountManager } from './MailAccountManager';

interface Props {
  onCompose?: (accountId: string) => void;
}

export function MailAccountList({ onCompose }: Props) {
  const { accounts, selectedAccountId, selectAccount, folders, selectedFolderId, selectFolder, syncAccount, syncing, setViewMode, resetData } = useMailStore();
  const [showManager, setShowManager] = useState(false);

  const handleSelectAccount = (id: string) => {
    selectAccount(id);
  };

  const handleSelectFolder = (accountId: string, folderId: number) => {
    selectFolder(accountId, folderId);
  };

  return (
    <div className="flex flex-col h-full">
      <div className="flex items-center justify-between px-3 py-2 border-b border-[var(--color-border)]">
        <span className="text-xs font-semibold text-[var(--color-text-secondary)]">账户</span>
        <button
          onClick={() => setShowManager(true)}
          className="p-1 rounded hover:bg-[var(--color-surface)] text-[var(--color-text-muted)]"
          title="账户管理"
        >
          <Settings size={13} />
        </button>
      </div>

      {showManager && (
        <MailAccountManager onClose={() => setShowManager(false)} />
      )}

      <div className="flex-1 overflow-y-auto">
        {accounts.map((account) => (
          <div key={account.id}>
            <div className="flex items-center">
              <button
                onClick={() => handleSelectAccount(account.id)}
                className={`flex-1 text-left px-3 py-1.5 text-xs font-medium transition-colors
                  ${selectedAccountId === account.id
                    ? 'bg-[var(--color-surface)] text-[var(--color-accent)]'
                    : 'text-[var(--color-text-secondary)] hover:bg-[var(--color-surface)]'
                  }`}
              >
                {account.name}
              </button>
              {selectedAccountId === account.id && (
                <div className="flex items-center gap-0.5 pr-1">
                  <button
                    onClick={() => onCompose?.(account.id)}
                    className="p-0.5 rounded text-[var(--color-text-muted)] hover:text-[var(--color-accent)]"
                    title="用此账户写信"
                  >
                    <PenLine size={12} />
                  </button>
                  <button
                    onClick={() => syncAccount(account.id)}
                    disabled={syncing.has(account.id)}
                    className="p-0.5 rounded text-[var(--color-text-muted)] hover:text-[var(--color-accent)] disabled:opacity-30"
                    title="同步账户"
                  >
                    <RefreshCw size={12} className={syncing.has(account.id) ? 'animate-spin' : ''} />
                  </button>
                </div>
              )}
            </div>
            {selectedAccountId === account.id && folders[account.id] && (
              <div className="ml-2">
                {folders[account.id].map((f) => (
                  <button
                    key={f.id}
                    onClick={() => handleSelectFolder(account.id, f.id)}
                    className={`w-full text-left px-3 py-1 text-xs transition-colors
                      ${selectedFolderId === f.id
                        ? 'bg-[var(--color-surface)] text-[var(--color-text-primary)] font-medium'
                        : 'text-[var(--color-text-muted)] hover:bg-[var(--color-surface)]'
                      }`}
                  >
                    {f.name}
                  </button>
                ))}
                <button
                  onClick={() => setViewMode('cold-manager')}
                  className="w-full text-left px-3 py-1 text-xs text-[var(--color-text-muted)] hover:bg-[var(--color-surface)] flex items-center gap-1"
                >
                  <Archive size={12} /> 冷数据管理
                </button>
                <button
                  onClick={() => { if (confirm(`确定要重置「${account.name}」的本地邮件数据吗？账户设置会保留。`)) { resetData(account.id).then(() => location.reload()); } }}
                  className="w-full text-left px-3 py-1 text-xs text-[var(--color-text-muted)] hover:bg-[var(--color-surface)] flex items-center gap-1"
                >
                  <RotateCcw size={12} /> 重置本地数据
                </button>
              </div>
            )}
          </div>
        ))}
      </div>
    </div>
  );
}
