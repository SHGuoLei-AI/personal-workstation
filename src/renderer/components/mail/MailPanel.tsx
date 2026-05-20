import { useEffect, useState } from 'react';
import { useMailStore } from '../../stores/mail-store';
import { MailAccountList, MailAccountSetupInline } from './MailAccountList';
import { MailList } from './MailList';
import { MailDetail } from './MailDetail';
import { MailCompose } from './MailCompose';
import { MailColdView } from './MailColdView';
import { MailColdManager } from './MailColdManager';

export function MailPanel() {
  const { accounts, fetchAccounts, initPushListeners, loading, selectedMessage, selectedAccountId, viewMode } = useMailStore();
  const [showSetup, setShowSetup] = useState(false);
  const [replyTo, setReplyTo] = useState<{ id: string; subject: string; fromAddr: string } | undefined>();

  useEffect(() => {
    fetchAccounts();
    const cleanup = initPushListeners();
    return cleanup;
  }, []);

  const handleReply = () => {
    if (selectedMessage) {
      setReplyTo({
        id: selectedMessage.id,
        subject: selectedMessage.subject,
        fromAddr: selectedMessage.from_addr,
      });
    }
  };

  const handleCloseReply = () => {
    setReplyTo(undefined);
  };

  if (loading && accounts.length === 0) {
    return (
      <div className="flex items-center justify-center h-full text-sm text-[var(--color-text-muted)]">
        加载中...
      </div>
    );
  }

  if (accounts.length === 0) {
    return (
      <div className="flex items-center justify-center h-full">
        {showSetup ? (
          <div className="w-80">
            <MailAccountSetupInline
              onDone={() => setShowSetup(false)}
              onCancel={() => setShowSetup(false)}
            />
          </div>
        ) : (
          <div className="text-center space-y-4">
            <div className="text-4xl">📧</div>
            <h2 className="text-lg font-semibold">尚未配置邮件账户</h2>
            <p className="text-sm text-[var(--color-text-muted)]">添加你的第一个邮箱账户开始使用</p>
            <button
              onClick={() => setShowSetup(true)}
              className="px-4 py-2 text-sm rounded bg-[var(--color-accent)] hover:bg-[var(--color-accent-hover)]"
            >
              添加账户
            </button>
          </div>
        )}
      </div>
    );
  }

  if (viewMode === 'cold') {
    return <MailColdView />;
  }

  if (viewMode === 'cold-manager') {
    return <MailColdManager />;
  }

  return (
    <div className="flex flex-col h-full">
      <div className="flex flex-1 overflow-hidden">
        <div className="w-56 shrink-0 border-r border-[var(--color-border)]">
          <MailAccountList />
        </div>
        <div className="w-96 shrink-0 border-r border-[var(--color-border)] flex flex-col">
          <MailList />
        </div>
        <div className="flex-1 flex flex-col overflow-hidden">
          <MailDetail onReply={handleReply} />
        </div>
      </div>
      <MailCompose replyTo={replyTo} onClose={handleCloseReply} accountId={selectedAccountId || undefined} />
    </div>
  );
}
