import { useState } from 'react';
import { X } from 'lucide-react';
import { useMailStore } from '../../stores/mail-store';

interface Props {
  replyTo?: { id: string; subject: string; fromAddr: string };
  onClose?: () => void;
  accountId?: string;
}

export function MailCompose({ replyTo, onClose, accountId }: Props) {
  const { sendMessage, selectedAccountId } = useMailStore();
  const [open, setOpen] = useState(false);
  const [form, setForm] = useState({ to: replyTo?.fromAddr || '', subject: replyTo ? `Re: ${replyTo.subject}` : '', body: '' });
  const [sending, setSending] = useState(false);

  const effectiveAccountId = accountId || selectedAccountId || '';

  const handleSend = async () => {
    if (!form.to || !form.subject || !effectiveAccountId) return;
    setSending(true);
    const result = await sendMessage({ accountId: effectiveAccountId, ...form });
    setSending(false);
    if (result.sent) {
      setOpen(false);
      setForm({ to: '', subject: '', body: '' });
      onClose?.();
    }
  };

  if (replyTo && !open) {
    return null;
  }

  if (!replyTo && !open) {
    return (
      <div className="p-2 border-t border-[var(--color-border)] shrink-0">
        <button
          onClick={() => setOpen(true)}
          className="px-3 py-1.5 text-xs rounded bg-[var(--color-accent)] hover:bg-[var(--color-accent-hover)]"
        >
          撰写新邮件
        </button>
      </div>
    );
  }

  return (
    <div className="border-t border-[var(--color-border)] shrink-0">
      <div className="flex items-center justify-between px-3 py-1.5 border-b border-[var(--color-border)]">
        <span className="text-xs font-medium">{replyTo ? '回复邮件' : '撰写新邮件'}</span>
        <button onClick={() => { setOpen(false); onClose?.(); }} className="p-0.5 rounded hover:bg-[var(--color-surface)] text-[var(--color-text-muted)]">
          <X size={14} />
        </button>
      </div>
      <div className="p-3 space-y-2">
        <input className="w-full px-2 py-1 text-xs rounded bg-[var(--color-surface)] border border-[var(--color-border)] outline-none focus:border-[var(--color-accent)]"
          placeholder="收件人" value={form.to} onChange={(e) => setForm({ ...form, to: e.target.value })} />
        <input className="w-full px-2 py-1 text-xs rounded bg-[var(--color-surface)] border border-[var(--color-border)] outline-none focus:border-[var(--color-accent)]"
          placeholder="主题" value={form.subject} onChange={(e) => setForm({ ...form, subject: e.target.value })} />
        <textarea className="w-full px-2 py-1.5 text-xs rounded bg-[var(--color-surface)] border border-[var(--color-border)] outline-none focus:border-[var(--color-accent)] resize-none"
          rows={6} placeholder="邮件正文..." value={form.body} onChange={(e) => setForm({ ...form, body: e.target.value })} />
        <div className="flex gap-2">
          <button onClick={handleSend} disabled={sending || !effectiveAccountId}
            className="px-3 py-1 text-xs rounded bg-[var(--color-accent)] hover:bg-[var(--color-accent-hover)] disabled:opacity-50">
            {sending ? '发送中...' : '发送'}
          </button>
          <button onClick={() => { setOpen(false); onClose?.(); }} className="px-3 py-1 text-xs rounded border border-[var(--color-border)] hover:bg-[var(--color-panel)]">取消</button>
        </div>
      </div>
    </div>
  );
}
