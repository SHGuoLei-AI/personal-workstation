import { useState, useCallback } from 'react';
import { Paperclip } from 'lucide-react';
import { useMailStore } from '../../stores/mail-store';

const PAGE_SIZE = 50;

export function MailList() {
  const {
    messages, totalMessages, loading, selectedMessage, selectMessage,
    selectedAccountId, selectedFolderId, fetchMessages,
    archiveMessages, deleteMessages, markRead,
  } = useMailStore();

  const [selectedIds, setSelectedIds] = useState<Set<string>>(new Set());
  const [page, setPage] = useState(0);
  const [jumpInput, setJumpInput] = useState('');
  const totalPages = Math.max(1, Math.ceil(totalMessages / PAGE_SIZE));

  const loadPage = useCallback((p: number) => {
    if (!selectedAccountId || !selectedFolderId) return;
    setPage(p);
    setSelectedIds(new Set());
    fetchMessages({ accountId: selectedAccountId, folderId: selectedFolderId, limit: PAGE_SIZE, offset: p * PAGE_SIZE });
  }, [selectedAccountId, selectedFolderId, fetchMessages]);

  const toggleSelect = (id: string) => {
    setSelectedIds((prev) => {
      const next = new Set(prev);
      if (next.has(id)) next.delete(id); else next.add(id);
      return next;
    });
  };

  const toggleSelectAll = () => {
    if (selectedIds.size === messages.length) {
      setSelectedIds(new Set());
    } else {
      setSelectedIds(new Set(messages.map((m) => m.id)));
    }
  };

  const handleBatchMarkRead = (isRead: boolean) => {
    if (!selectedAccountId || selectedIds.size === 0) return;
    markRead(selectedAccountId, [...selectedIds], isRead);
    setSelectedIds(new Set());
  };

  const handleBatchArchive = () => {
    if (!selectedAccountId || selectedIds.size === 0) return;
    archiveMessages(selectedAccountId, [...selectedIds]);
    setSelectedIds(new Set());
  };

  const handleBatchDelete = () => {
    if (!selectedAccountId || selectedIds.size === 0) return;
    deleteMessages(selectedAccountId, [...selectedIds]);
    setSelectedIds(new Set());
  };

  const handleJump = () => {
    const target = parseInt(jumpInput, 10);
    if (Number.isFinite(target) && target >= 1 && target <= totalPages) {
      loadPage(target - 1);
      setJumpInput('');
    }
  };

  if (loading) {
    return (
      <div className="flex items-center justify-center h-full text-xs text-[var(--color-text-muted)]">
        加载中...
      </div>
    );
  }

  if (messages.length === 0) {
    return (
      <div className="flex items-center justify-center h-full text-xs text-[var(--color-text-muted)]">
        暂无邮件
      </div>
    );
  }

  const fmtDate = (dateStr: string) => {
    if (!dateStr) return '';
    try {
      const d = new Date(dateStr);
      const now = new Date();
      if (d.toDateString() === now.toDateString()) {
        return d.toLocaleTimeString('zh-CN', { hour: '2-digit', minute: '2-digit' });
      }
      return `${d.getMonth() + 1}/${d.getDate()}`;
    } catch { return dateStr; }
  };

  return (
    <>
      {/* Batch toolbar */}
      {selectedIds.size > 0 && (
        <div className="px-2 py-1 border-b border-[var(--color-border)] bg-[var(--color-surface)] flex items-center gap-1 text-[11px]">
          <span className="text-[var(--color-text-muted)] mr-1">已选 {selectedIds.size}</span>
          <button onClick={() => handleBatchMarkRead(true)} className="px-1.5 py-0.5 rounded hover:bg-[var(--color-panel)]">已读</button>
          <button onClick={() => handleBatchMarkRead(false)} className="px-1.5 py-0.5 rounded hover:bg-[var(--color-panel)]">未读</button>
          <button onClick={handleBatchArchive} className="px-1.5 py-0.5 rounded hover:bg-[var(--color-panel)]">归档</button>
          <button onClick={handleBatchDelete} className="px-1.5 py-0.5 rounded text-red-500 hover:bg-red-50">删除</button>
        </div>
      )}

      {/* Header */}
      <div className="px-3 py-1.5 border-b border-[var(--color-border)] text-[10px] text-[var(--color-text-muted)] flex items-center justify-between">
        <div className="flex items-center gap-2">
          <input type="checkbox" checked={selectedIds.size === messages.length && messages.length > 0}
            onChange={toggleSelectAll} className="w-3 h-3" />
          <span>共 {totalMessages} 封</span>
        </div>
        <span>{page + 1}/{totalPages}</span>
      </div>

      {/* Message list */}
      <div className="flex-1 overflow-y-auto">
        {messages.map((m) => {
          const isUnread = !m.flags?.includes('\\Seen');
          const isSelected = selectedMessage?.id === m.id;
          const isChecked = selectedIds.has(m.id);
          return (
            <div
              key={m.id}
              className={`flex items-center border-b border-[var(--color-border)] transition-colors cursor-pointer
                ${isSelected
                  ? 'bg-[var(--color-surface)] border-l-2 border-l-[var(--color-accent)]'
                  : 'hover:bg-[var(--color-surface)] border-l-2 border-l-transparent'
                }`}
            >
              <input type="checkbox" checked={isChecked}
                onChange={() => toggleSelect(m.id)}
                onClick={(e) => e.stopPropagation()}
                className="w-3 h-3 mx-2 shrink-0" />
              <button
                onClick={() => selectMessage(m.id)}
                className="flex-1 text-left px-2 py-2 min-w-0"
              >
                <div className="flex items-center justify-between">
                  <span className={`text-xs truncate max-w-[160px] ${isUnread ? 'font-semibold text-[var(--color-text-primary)]' : 'text-[var(--color-text-secondary)]'}`}>
                    {m.from_name || m.from_addr || '(无发件人)'}
                  </span>
                  <div className="flex items-center gap-1">
                    {m.has_attachments && <Paperclip size={10} className="text-[var(--color-text-muted)] shrink-0" />}
                    <span className="text-[10px] text-[var(--color-text-muted)] shrink-0">{fmtDate(m.date)}</span>
                  </div>
                </div>
                <div className={`text-xs truncate mt-0.5 ${isUnread ? 'font-medium text-[var(--color-text-primary)]' : 'text-[var(--color-text-muted)]'}`}>
                  {m.subject || '(无主题)'}
                </div>
              </button>
            </div>
          );
        })}
      </div>

      {/* Pagination */}
      {totalPages > 1 && (
        <div className="flex items-center justify-between px-3 py-1.5 border-t border-[var(--color-border)] text-[10px] shrink-0">
          <button onClick={() => loadPage(page - 1)} disabled={page === 0}
            className="px-2 py-0.5 rounded border border-[var(--color-border)] disabled:opacity-30 hover:bg-[var(--color-surface)]">
            上一页
          </button>
          <div className="flex items-center gap-1.5">
            <span className="text-[var(--color-text-muted)]">第 {page + 1}/{totalPages} 页</span>
            <input
              value={jumpInput}
              onChange={(e) => setJumpInput(e.target.value)}
              onKeyDown={(e) => e.key === 'Enter' && handleJump()}
              placeholder="跳至"
              className="w-10 px-1 py-0.5 text-[10px] rounded bg-[var(--color-surface)] border border-[var(--color-border)] outline-none focus:border-[var(--color-accent)] text-center"
            />
            <button onClick={handleJump}
              className="px-1.5 py-0.5 rounded border border-[var(--color-border)] hover:bg-[var(--color-surface)]">
              跳转
            </button>
          </div>
          <button onClick={() => loadPage(page + 1)} disabled={page >= totalPages - 1}
            className="px-2 py-0.5 rounded border border-[var(--color-border)] disabled:opacity-30 hover:bg-[var(--color-surface)]">
            下一页
          </button>
        </div>
      )}
    </>
  );
}
