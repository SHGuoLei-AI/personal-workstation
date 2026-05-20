import { useState } from 'react';
import { Plus, RefreshCw, Archive, RotateCcw } from 'lucide-react';
import { useMailStore } from '../../stores/mail-store';

export function MailAccountList() {
  const { accounts, selectedAccountId, selectAccount, folders, selectedFolderId, selectFolder, fetchAccounts, syncAccount, syncing, setViewMode, resetData } = useMailStore();
  const [showSetup, setShowSetup] = useState(false);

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
          onClick={() => setShowSetup(!showSetup)}
          className="p-1 rounded hover:bg-[var(--color-surface)] text-[var(--color-text-muted)]"
          title="添加账户"
        >
          <Plus size={14} />
        </button>
      </div>

      {showSetup && (
        <MailAccountSetupInline onDone={() => { setShowSetup(false); fetchAccounts(); }} onCancel={() => setShowSetup(false)} />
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
                  onClick={() => { if (confirm('确定要重置本地邮件数据吗？账户设置会保留。')) { resetData().then(() => location.reload()); } }}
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

export function MailAccountSetupInline({ onDone, onCancel }: { onDone: () => void; onCancel: () => void }) {
  const { addAccount } = useMailStore();
  const [form, setForm] = useState({
    name: '', email: '', imapHost: '', imapPort: 993,
    smtpHost: '', smtpPort: 587, useTls: true, authType: 'password' as const,
    password: '',
  });

  const handleSubmit = async () => {
    if (!form.name || !form.email || !form.imapHost || !form.smtpHost) return;
    await addAccount(form);
    onDone();
  };

  return (
    <div className="p-3 border-b border-[var(--color-border)] space-y-2 bg-[var(--color-surface)]">
      <div className="text-xs font-medium">添加账户</div>
      <input className="w-full px-2 py-1 text-xs rounded bg-[var(--color-panel)] border border-[var(--color-border)] outline-none focus:border-[var(--color-accent)]"
        placeholder="显示名称" value={form.name} onChange={(e) => setForm({ ...form, name: e.target.value })} />
      <input className="w-full px-2 py-1 text-xs rounded bg-[var(--color-panel)] border border-[var(--color-border)] outline-none focus:border-[var(--color-accent)]"
        placeholder="邮箱地址" value={form.email} onChange={(e) => setForm({ ...form, email: e.target.value })} />
      <input className="w-full px-2 py-1 text-xs rounded bg-[var(--color-panel)] border border-[var(--color-border)] outline-none focus:border-[var(--color-accent)]"
        placeholder="IMAP 服务器" value={form.imapHost} onChange={(e) => setForm({ ...form, imapHost: e.target.value })} />
      <input className="w-full px-2 py-1 text-xs rounded bg-[var(--color-panel)] border border-[var(--color-border)] outline-none focus:border-[var(--color-accent)]"
        placeholder="SMTP 服务器" value={form.smtpHost} onChange={(e) => setForm({ ...form, smtpHost: e.target.value })} />
      <input className="w-full px-2 py-1 text-xs rounded bg-[var(--color-panel)] border border-[var(--color-border)] outline-none focus:border-[var(--color-accent)]"
        type="password" placeholder="密码" value={form.password} onChange={(e) => setForm({ ...form, password: e.target.value })} />
      <div className="flex gap-2">
        <button onClick={handleSubmit} className="flex-1 px-2 py-1 text-xs rounded bg-[var(--color-accent)] hover:bg-[var(--color-accent-hover)]">添加</button>
        <button onClick={onCancel} className="px-2 py-1 text-xs rounded border border-[var(--color-border)] hover:bg-[var(--color-panel)]">取消</button>
      </div>
    </div>
  );
}
