import { useState } from 'react';
import { X, Settings, Trash2, Check, Pencil, Plus } from 'lucide-react';
import { useMailStore } from '../../stores/mail-store';
import type { EmailAccount } from '../../../shared/types';

export function MailAccountManager({ onClose }: { onClose: () => void }) {
  const { accounts, addAccount, updateAccount, removeAccount, fetchAccounts, syncing } = useMailStore();
  const [editingId, setEditingId] = useState<string | null>(null);
  const [deleteTarget, setDeleteTarget] = useState<EmailAccount | null>(null);
  const [showAddForm, setShowAddForm] = useState(false);

  const handleSave = async (accountId: string, form: Record<string, string>) => {
    await updateAccount(accountId, {
      name: form.name,
      email: form.email,
      imapHost: form.imapHost,
      imapPort: Number(form.imapPort) || 993,
      smtpHost: form.smtpHost,
      smtpPort: Number(form.smtpPort) || 587,
      refreshInterval: Number(form.refreshInterval) || 0,
      ...(form.password ? { password: form.password } : {}),
    });
    setEditingId(null);
  };

  const handleAdd = async (form: Record<string, string>) => {
    if (!form.name || !form.email || !form.imapHost || !form.smtpHost) return;
    await addAccount({
      name: form.name,
      email: form.email,
      imapHost: form.imapHost,
      imapPort: Number(form.imapPort) || 993,
      smtpHost: form.smtpHost,
      smtpPort: Number(form.smtpPort) || 587,
      useTls: true,
      authType: 'password',
      password: form.password,
    });
    await fetchAccounts();
    setShowAddForm(false);
  };

  const handleDelete = async (accountId: string) => {
    await removeAccount(accountId);
    await fetchAccounts();
    setDeleteTarget(null);
  };

  return (
    <div className="fixed inset-0 z-50 flex items-start justify-center pt-[10vh]" onClick={onClose}>
      <div className="bg-[var(--color-panel)] border border-[var(--color-border)] rounded-lg shadow-2xl w-[480px] max-h-[70vh] flex flex-col"
        onClick={(e) => e.stopPropagation()}>
        {/* Header */}
        <div className="flex items-center justify-between px-4 py-3 border-b border-[var(--color-border)] shrink-0">
          <div className="flex items-center gap-2">
            <Settings size={14} />
            <span className="text-sm font-medium">账户管理</span>
          </div>
          <button onClick={onClose} className="p-1 rounded hover:bg-[var(--color-surface)]">
            <X size={14} />
          </button>
        </div>

        {/* Account list */}
        <div className="flex-1 overflow-y-auto p-4 space-y-3">
          {accounts.length === 0 && !showAddForm && (
            <div className="text-xs text-[var(--color-text-muted)] text-center py-8">暂无账户</div>
          )}
          {accounts.map((account) => (
            <div key={account.id}
              className={`border rounded-lg overflow-hidden transition-colors
                ${editingId === account.id ? 'border-[var(--color-accent)] bg-[var(--color-surface)]' : 'border-[var(--color-border)]'}`}>
              {editingId === account.id ? (
                <AccountEditForm
                  account={account}
                  onSave={(form) => handleSave(account.id, form)}
                  onCancel={() => setEditingId(null)}
                />
              ) : (
                <AccountSummary
                  account={account}
                  onEdit={() => setEditingId(account.id)}
                  onDelete={() => setDeleteTarget(account)}
                  isSyncing={syncing.has(account.id)}
                />
              )}
            </div>
          ))}

          {/* Add account section */}
          {!showAddForm ? (
            <button
              onClick={() => setShowAddForm(true)}
              className="w-full py-2 border border-dashed border-[var(--color-border)] rounded-lg text-xs text-[var(--color-text-muted)] hover:border-[var(--color-accent)] hover:text-[var(--color-accent)] flex items-center justify-center gap-1"
            >
              <Plus size={12} /> 添加账户
            </button>
          ) : (
            <div className="border border-[var(--color-accent)] rounded-lg bg-[var(--color-surface)] p-3 space-y-2">
              <div className="text-xs font-medium">新账户</div>
              <AddAccountForm onSave={handleAdd} onCancel={() => setShowAddForm(false)} />
            </div>
          )}
        </div>
      </div>

      {/* Delete confirmation */}
      {deleteTarget && (
        <div className="fixed inset-0 z-[60] flex items-center justify-center bg-black/20"
          onClick={() => setDeleteTarget(null)}>
          <div className="bg-[var(--color-panel)] border border-[var(--color-border)] rounded-lg p-6 shadow-xl w-[360px]"
            onClick={(e) => e.stopPropagation()}>
            <p className="text-sm mb-1">确定要删除账户「{deleteTarget.name}」吗？</p>
            <p className="text-xs text-[var(--color-text-muted)] mb-4">
              这将删除该账户的所有本地邮件数据和冷存储文件。此操作不可撤销。
            </p>
            <div className="flex gap-2 justify-end">
              <button onClick={() => setDeleteTarget(null)}
                className="px-3 py-1.5 text-xs rounded border border-[var(--color-border)] hover:bg-[var(--color-surface)]">
                取消
              </button>
              <button onClick={() => handleDelete(deleteTarget.id)}
                className="px-3 py-1.5 text-xs rounded bg-red-500 text-white hover:bg-red-600">
                确认删除
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}

function AccountSummary({ account, onEdit, onDelete, isSyncing }: {
  account: EmailAccount;
  onEdit: () => void;
  onDelete: () => void;
  isSyncing: boolean;
}) {
  return (
    <div className="p-3">
      <div className="flex items-center justify-between mb-2">
        <div>
          <span className="text-sm font-medium">{account.name}</span>
          <span className="text-xs text-[var(--color-text-muted)] ml-2">{account.email}</span>
          {isSyncing && <span className="text-[10px] text-[var(--color-accent)] ml-1 animate-pulse">同步中</span>}
        </div>
        <div className="flex items-center gap-1">
          <button onClick={onEdit}
            className="p-1 rounded hover:bg-[var(--color-surface)] hover:text-[var(--color-accent)]"
            title="编辑">
            <Pencil size={12} />
          </button>
          <button onClick={onDelete}
            className="p-1 rounded hover:bg-red-50 hover:text-red-500"
            title="删除">
            <Trash2 size={12} />
          </button>
        </div>
      </div>
      <div className="text-[10px] text-[var(--color-text-muted)] space-y-0.5">
        <div>IMAP: {account.imapHost}:{account.imapPort} · SMTP: {account.smtpHost}:{account.smtpPort} · TLS: {account.useTls ? '是' : '否'}</div>
      </div>
    </div>
  );
}

function AccountEditForm({ account, onSave, onCancel }: {
  account: EmailAccount;
  onSave: (form: Record<string, string>) => void;
  onCancel: () => void;
}) {
  const [form, setForm] = useState({
    name: account.name,
    email: account.email,
    imapHost: account.imapHost,
    imapPort: String(account.imapPort),
    smtpHost: account.smtpHost,
    smtpPort: String(account.smtpPort),
    password: '',
    refreshInterval: String(account.refreshInterval ?? 0),
  });

  return (
    <div className="p-3 space-y-2">
      <div className="grid grid-cols-2 gap-2">
        <div>
          <label className="text-[10px] text-[var(--color-text-muted)]">显示名称</label>
          <input value={form.name} onChange={(e) => setForm({ ...form, name: e.target.value })}
            className="w-full mt-0.5 px-2 py-1 text-xs rounded bg-[var(--color-panel)] border border-[var(--color-border)] outline-none focus:border-[var(--color-accent)]" />
        </div>
        <div>
          <label className="text-[10px] text-[var(--color-text-muted)]">邮箱地址</label>
          <input value={form.email} onChange={(e) => setForm({ ...form, email: e.target.value })}
            className="w-full mt-0.5 px-2 py-1 text-xs rounded bg-[var(--color-panel)] border border-[var(--color-border)] outline-none focus:border-[var(--color-accent)]" />
        </div>
        <div>
          <label className="text-[10px] text-[var(--color-text-muted)]">IMAP 服务器</label>
          <input value={form.imapHost} onChange={(e) => setForm({ ...form, imapHost: e.target.value })}
            className="w-full mt-0.5 px-2 py-1 text-xs rounded bg-[var(--color-panel)] border border-[var(--color-border)] outline-none focus:border-[var(--color-accent)]" />
        </div>
        <div>
          <label className="text-[10px] text-[var(--color-text-muted)]">IMAP 端口</label>
          <input value={form.imapPort} onChange={(e) => setForm({ ...form, imapPort: e.target.value })}
            className="w-full mt-0.5 px-2 py-1 text-xs rounded bg-[var(--color-panel)] border border-[var(--color-border)] outline-none focus:border-[var(--color-accent)]" />
        </div>
        <div>
          <label className="text-[10px] text-[var(--color-text-muted)]">SMTP 服务器</label>
          <input value={form.smtpHost} onChange={(e) => setForm({ ...form, smtpHost: e.target.value })}
            className="w-full mt-0.5 px-2 py-1 text-xs rounded bg-[var(--color-panel)] border border-[var(--color-border)] outline-none focus:border-[var(--color-accent)]" />
        </div>
        <div>
          <label className="text-[10px] text-[var(--color-text-muted)]">SMTP 端口</label>
          <input value={form.smtpPort} onChange={(e) => setForm({ ...form, smtpPort: e.target.value })}
            className="w-full mt-0.5 px-2 py-1 text-xs rounded bg-[var(--color-panel)] border border-[var(--color-border)] outline-none focus:border-[var(--color-accent)]" />
        </div>
      </div>
      <div>
        <label className="text-[10px] text-[var(--color-text-muted)]">密码（留空则不变）</label>
        <input type="password" value={form.password} onChange={(e) => setForm({ ...form, password: e.target.value })}
          placeholder="如需修改密码请填写"
          className="w-full mt-0.5 px-2 py-1 text-xs rounded bg-[var(--color-panel)] border border-[var(--color-border)] outline-none focus:border-[var(--color-accent)]" />
      </div>
      <div className="flex items-center justify-between">
        <label className="text-[10px] text-[var(--color-text-muted)]">自动刷新间隔</label>
        <select
          value={form.refreshInterval}
          onChange={(e) => setForm({ ...form, refreshInterval: e.target.value })}
          className="px-2 py-1 text-xs bg-[var(--color-panel)] border border-[var(--color-border)] rounded text-[var(--color-text-primary)] focus:outline-none focus:border-[var(--color-accent)]"
        >
          <option value="0">关闭</option>
          <option value="60">1 分钟</option>
          <option value="300">5 分钟</option>
          <option value="600">10 分钟</option>
          <option value="1800">30 分钟</option>
          <option value="3600">1 小时</option>
        </select>
      </div>
      <div className="flex gap-2 pt-1">
        <button onClick={() => onSave(form)}
          className="flex-1 px-2 py-1.5 text-xs rounded bg-[var(--color-accent)] text-white hover:opacity-90 flex items-center justify-center gap-1">
          <Check size={12} /> 保存
        </button>
        <button onClick={onCancel}
          className="px-3 py-1.5 text-xs rounded border border-[var(--color-border)] hover:bg-[var(--color-surface)]">
          取消
        </button>
      </div>
    </div>
  );
}

function AddAccountForm({ onSave, onCancel }: {
  onSave: (form: Record<string, string>) => void;
  onCancel: () => void;
}) {
  const [form, setForm] = useState({
    name: '', email: '', imapHost: '', imapPort: '993',
    smtpHost: '', smtpPort: '587', password: '',
  });

  return (
    <div className="space-y-2">
      <div className="grid grid-cols-2 gap-2">
        <div>
          <label className="text-[10px] text-[var(--color-text-muted)]">显示名称</label>
          <input value={form.name} onChange={(e) => setForm({ ...form, name: e.target.value })}
            className="w-full mt-0.5 px-2 py-1 text-xs rounded bg-[var(--color-panel)] border border-[var(--color-border)] outline-none focus:border-[var(--color-accent)]" />
        </div>
        <div>
          <label className="text-[10px] text-[var(--color-text-muted)]">邮箱地址</label>
          <input value={form.email} onChange={(e) => setForm({ ...form, email: e.target.value })}
            className="w-full mt-0.5 px-2 py-1 text-xs rounded bg-[var(--color-panel)] border border-[var(--color-border)] outline-none focus:border-[var(--color-accent)]" />
        </div>
        <div>
          <label className="text-[10px] text-[var(--color-text-muted)]">IMAP 服务器</label>
          <input value={form.imapHost} onChange={(e) => setForm({ ...form, imapHost: e.target.value })}
            className="w-full mt-0.5 px-2 py-1 text-xs rounded bg-[var(--color-panel)] border border-[var(--color-border)] outline-none focus:border-[var(--color-accent)]" />
        </div>
        <div>
          <label className="text-[10px] text-[var(--color-text-muted)]">IMAP 端口</label>
          <input value={form.imapPort} onChange={(e) => setForm({ ...form, imapPort: e.target.value })}
            className="w-full mt-0.5 px-2 py-1 text-xs rounded bg-[var(--color-panel)] border border-[var(--color-border)] outline-none focus:border-[var(--color-accent)]" />
        </div>
        <div>
          <label className="text-[10px] text-[var(--color-text-muted)]">SMTP 服务器</label>
          <input value={form.smtpHost} onChange={(e) => setForm({ ...form, smtpHost: e.target.value })}
            className="w-full mt-0.5 px-2 py-1 text-xs rounded bg-[var(--color-panel)] border border-[var(--color-border)] outline-none focus:border-[var(--color-accent)]" />
        </div>
        <div>
          <label className="text-[10px] text-[var(--color-text-muted)]">SMTP 端口</label>
          <input value={form.smtpPort} onChange={(e) => setForm({ ...form, smtpPort: e.target.value })}
            className="w-full mt-0.5 px-2 py-1 text-xs rounded bg-[var(--color-panel)] border border-[var(--color-border)] outline-none focus:border-[var(--color-accent)]" />
        </div>
      </div>
      <div>
        <label className="text-[10px] text-[var(--color-text-muted)]">密码</label>
        <input type="password" value={form.password} onChange={(e) => setForm({ ...form, password: e.target.value })}
          className="w-full mt-0.5 px-2 py-1 text-xs rounded bg-[var(--color-panel)] border border-[var(--color-border)] outline-none focus:border-[var(--color-accent)]" />
      </div>
      <div className="flex gap-2 pt-1">
        <button onClick={() => onSave(form)}
          className="flex-1 px-2 py-1.5 text-xs rounded bg-[var(--color-accent)] text-white hover:opacity-90 flex items-center justify-center gap-1">
          <Check size={12} /> 添加
        </button>
        <button onClick={onCancel}
          className="px-3 py-1.5 text-xs rounded border border-[var(--color-border)] hover:bg-[var(--color-surface)]">
          取消
        </button>
      </div>
    </div>
  );
}
