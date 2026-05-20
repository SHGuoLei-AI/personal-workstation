import { useMailStore } from '../../stores/mail-store';

interface Props {
  onReply?: () => void;
}

export function MailDetail({ onReply }: Props) {
  const { selectedMessage, selectedAccountId, archiveMessages, deleteMessages, markRead, selectMessage } = useMailStore();

  if (!selectedMessage) {
    return (
      <div className="flex items-center justify-center h-full text-xs text-[var(--color-text-muted)]">
        选择邮件查看详情
      </div>
    );
  }

  const m = selectedMessage;
  const isUnread = !m.flags?.includes('\\Seen');
  const accountId = selectedAccountId || '';

  const handleArchive = () => {
    archiveMessages(accountId, [m.id]);
    selectMessage('');
  };

  const handleDelete = () => {
    deleteMessages(accountId, [m.id]);
    selectMessage('');
  };

  const handleToggleRead = () => {
    markRead(accountId, [m.id], isUnread);
  };

  return (
    <div className="flex flex-col h-full overflow-hidden">
      {/* Action bar */}
      <div className="flex items-center gap-1 px-3 py-1.5 border-b border-[var(--color-border)] shrink-0 text-[11px]">
        <button onClick={onReply} className="px-2 py-0.5 rounded hover:bg-[var(--color-surface)]">回复</button>
        <button onClick={handleArchive} className="px-2 py-0.5 rounded hover:bg-[var(--color-surface)]">归档</button>
        <button onClick={handleDelete} className="px-2 py-0.5 rounded hover:bg-red-50 text-red-500">删除</button>
        <button onClick={handleToggleRead} className="px-2 py-0.5 rounded hover:bg-[var(--color-surface)]">
          {isUnread ? '标记已读' : '标记未读'}
        </button>
      </div>

      <div className="p-4 border-b border-[var(--color-border)] shrink-0">
        <h2 className="text-sm font-semibold mb-2">{m.subject || '(无主题)'}</h2>
        <div className="space-y-1 text-xs text-[var(--color-text-secondary)]">
          <div className="flex justify-between">
            <span>
              <span className="text-[var(--color-text-muted)]">发件人: </span>
              {m.from_name} &lt;{m.from_addr}&gt;
            </span>
          </div>
          <div>
            <span className="text-[var(--color-text-muted)]">收件人: </span>
            {m.to_list}
          </div>
          <div>
            <span className="text-[var(--color-text-muted)]">日期: </span>
            {m.date}
          </div>
        </div>
      </div>

      <div className="flex-1 overflow-y-auto p-4">
        {m.html_body ? (
          <div
            className="text-sm text-[var(--color-text-secondary)] [&_a]:text-[var(--color-accent)]"
            dangerouslySetInnerHTML={{ __html: m.html_body }}
          />
        ) : m.text_body ? (
          <pre className="text-sm text-[var(--color-text-secondary)] whitespace-pre-wrap font-sans">
            {m.text_body}
          </pre>
        ) : (
          <div className="text-xs text-[var(--color-text-muted)]">（邮件正文未加载）</div>
        )}

        {m.has_attachments ? (
          <div className="mt-4 pt-4 border-t border-[var(--color-border)]">
            <span className="text-xs text-[var(--color-text-muted)]">📎 包含附件</span>
          </div>
        ) : null}
      </div>
    </div>
  );
}
