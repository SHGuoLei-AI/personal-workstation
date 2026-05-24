import { useEffect, useState } from 'react';
import { useMailStore } from '../../stores/mail-store';
import { MailAccountList } from './MailAccountList';
import { MailAccountManager } from './MailAccountManager';
import { MailList } from './MailList';
import { MailDetail } from './MailDetail';
import { MailCompose } from './MailCompose';
import { MailColdView } from './MailColdView';
import { MailColdManager } from './MailColdManager';

export function MailPanel() {
  const { accounts, fetchAccounts, initPushListeners, loading, selectedMessage, selectedAccountId, viewMode } = useMailStore();
  const [showManager, setShowManager] = useState(false);
  const [replyTo, setReplyTo] = useState<{ id: string; subject: string; fromAddr: string } | undefined>();
  const [composeAccount, setComposeAccount] = useState<string | null>(null);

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

  const handleCloseCompose = () => {
    setReplyTo(undefined);
    setComposeAccount(null);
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
        <div className="text-center space-y-4">
          <div className="text-4xl">📧</div>
          <h2 className="text-lg font-semibold">尚未配置邮件账户</h2>
          <p className="text-sm text-[var(--color-text-muted)]">添加你的邮箱账户开始使用</p>
          <button
            onClick={() => setShowManager(true)}
            className="px-4 py-2 text-sm rounded bg-[var(--color-accent)] hover:bg-[var(--color-accent-hover)]"
          >
            管理账户
          </button>
        </div>
        {showManager && <MailAccountManager onClose={() => setShowManager(false)} />}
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
          <MailAccountList onCompose={(id) => setComposeAccount(id)} />
        </div>
        <div className="w-96 shrink-0 border-r border-[var(--color-border)] flex flex-col">
          <MailList />
        </div>
        <div className="flex-1 flex flex-col overflow-hidden">
          <MailDetail onReply={handleReply} />
        </div>
      </div>
      <MailCompose
        replyTo={replyTo}
        onClose={handleCloseCompose}
        accountId={composeAccount || selectedAccountId || undefined}
        autoOpen={!!composeAccount}
      />
    </div>
  );
}
