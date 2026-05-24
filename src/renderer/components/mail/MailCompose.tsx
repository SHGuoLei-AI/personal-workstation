import { useState, useEffect } from 'react';
import { X } from 'lucide-react';
import { useMailStore } from '../../stores/mail-store';

function FieldLabel({ label }: { label: string }) {
  return <div className="text-[10px] text-[var(--color-text-muted)] mb-0.5">{label}</div>;
}

interface Props {
  replyTo?: { id: string; subject: string; fromAddr: string };
  onClose?: () => void;
  accountId?: string;
  autoOpen?: boolean;
}

export function MailCompose({ replyTo, onClose, accountId, autoOpen }: Props) {
  const { sendMessage, selectedAccountId, accounts } = useMailStore();
  const [open, setOpen] = useState(false);
  const [form, setForm] = useState({ to: '', subject: '', body: '' });
  const [sending, setSending] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const effectiveAccountId = accountId || selectedAccountId || '';
  const senderAccount = accounts.find((a) => a.id === effectiveAccountId);
  const senderEmail = senderAccount?.email || '';

  // Open compose when triggered externally (pen icon or reply)
  useEffect(() => {
    if (autoOpen) setOpen(true);
  }, [autoOpen]);

  useEffect(() => {
    if (replyTo) {
      setForm({
        to: replyTo.fromAddr || '',
        subject: `Re: ${replyTo.subject}`,
        body: '',
      });
      setOpen(true);
    }
  }, [replyTo]);

  const handleSend = async () => {
    if (!form.to || !form.subject || !effectiveAccountId) return;
    setSending(true);
    setError(null);
    const result = await sendMessage({ accountId: effectiveAccountId, to: form.to, subject: form.subject, body: form.body });
    setSending(false);
    if (result.sent) {
      setOpen(false);
      setForm({ to: '', subject: '', body: '' });
      onClose?.();
    } else {
      setError(result.error || '发送失败');
    }
  };

  const handleClose = () => {
    setOpen(false);
    setError(null);
    onClose?.();
  };

  if (!open) return null;

  return (
    <div className="border-t border-[var(--color-border)] shrink-0">
      <div className="flex items-center justify-between px-3 py-1.5 border-b border-[var(--color-border)]">
        <span className="text-xs font-medium">{replyTo ? '回复邮件' : '撰写新邮件'}</span>
        <button onClick={handleClose} className="p-0.5 rounded hover:bg-[var(--color-surface)] text-[var(--color-text-muted)]">
          <X size={14} />
        </button>
      </div>
      <div className="p-3 space-y-2">
        <div>
          <FieldLabel label="发件人" />
          <input className="w-full px-2 py-1 text-xs rounded bg-[var(--color-border)] border border-[var(--color-border)] text-[var(--color-text-muted)] cursor-default"
            value={senderEmail} readOnly />
        </div>
        <div>
          <FieldLabel label="收件人" />
          <input className="w-full px-2 py-1 text-xs rounded bg-[var(--color-surface)] border border-[var(--color-border)] outline-none focus:border-[var(--color-accent)]"
            placeholder="请输入收件人邮箱" value={form.to} onChange={(e) => setForm({ ...form, to: e.target.value })} />
        </div>
        <div>
          <FieldLabel label="标题" />
          <input className="w-full px-2 py-1 text-xs rounded bg-[var(--color-surface)] border border-[var(--color-border)] outline-none focus:border-[var(--color-accent)]"
            placeholder="请输入邮件标题" value={form.subject} onChange={(e) => setForm({ ...form, subject: e.target.value })} />
        </div>
        <div>
          <FieldLabel label="正文" />
          <textarea className="w-full px-2 py-1.5 text-xs rounded bg-[var(--color-surface)] border border-[var(--color-border)] outline-none focus:border-[var(--color-accent)] resize-none"
            rows={6} placeholder="请输入邮件正文..." value={form.body} onChange={(e) => setForm({ ...form, body: e.target.value })} />
        </div>
        {error && <div className="text-xs text-red-500">{error}</div>}
        <div className="flex gap-2">
          <button onClick={handleSend} disabled={sending || !effectiveAccountId}
            className="px-3 py-1 text-xs rounded bg-[var(--color-accent)] hover:bg-[var(--color-accent-hover)] disabled:opacity-50">
            {sending ? '发送中...' : '发送'}
          </button>
          <button onClick={handleClose} className="px-3 py-1 text-xs rounded border border-[var(--color-border)] hover:bg-[var(--color-panel)]">取消</button>
        </div>
      </div>
    </div>
  );
}
