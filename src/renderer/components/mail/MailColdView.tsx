import { useState, useEffect } from 'react';
import { ArrowLeft, FolderOpen } from 'lucide-react';
import { useMailStore } from '../../stores/mail-store';

export function MailColdView() {
  const {
    accounts, selectedAccountId, selectAccount,
    coldStats, coldFiles, searchResults,
    fetchColdStats, fetchColdFiles, coldStore, coldSearch,
    syncing, loading, setViewMode,
  } = useMailStore();

  const [searchQuery, setSearchQuery] = useState('');
  const [selectedGranularity, setSelectedGranularity] = useState<'year' | 'quarter' | 'month'>('quarter');
  const [activeTab, setActiveTab] = useState<'search' | 'import' | 'manage'>('search');

  useEffect(() => {
    if (selectedAccountId) {
      fetchColdStats(selectedAccountId);
      fetchColdFiles(selectedAccountId);
    }
  }, [selectedAccountId]);

  const handleSearch = () => {
    if (!selectedAccountId || !searchQuery.trim()) return;
    coldSearch(selectedAccountId, searchQuery, 50);
  };

  const handleImport = () => {
    if (!selectedAccountId) return;
    coldStore(selectedAccountId, 'INBOX', selectedGranularity);
  };

  const isImporting = selectedAccountId ? syncing.has(selectedAccountId) : false;

  const stats = selectedAccountId ? coldStats[selectedAccountId] : null;

  return (
    <div className="flex flex-col h-full p-4 space-y-4 overflow-y-auto">
      <div className="flex items-center justify-between">
        <div className="flex items-center gap-2">
          <button onClick={() => setViewMode('mail')} className="p-0.5 rounded hover:bg-[var(--color-surface)]">
            <ArrowLeft size={14} />
          </button>
          <h2 className="text-sm font-semibold">冷数据管理</h2>
        </div>
        <button onClick={() => setViewMode('cold-manager')} className="flex items-center gap-1 px-2 py-1 text-xs rounded border border-[var(--color-border)] hover:bg-[var(--color-surface)]">
          <FolderOpen size={12} /> 文件管理
        </button>
      </div>

      {/* Account selector */}
      <div className="flex gap-2 flex-wrap">
        {accounts.map((a) => (
          <button key={a.id} onClick={() => selectAccount(a.id)}
            className={`px-2 py-1 text-xs rounded ${selectedAccountId === a.id ? 'bg-[var(--color-accent)] text-white' : 'border border-[var(--color-border)] hover:bg-[var(--color-surface)]'}`}>
            {a.name}
          </button>
        ))}
      </div>

      {!selectedAccountId ? (
        <div className="text-xs text-[var(--color-text-muted)]">选择一个账户查看冷数据</div>
      ) : (
        <>
          {/* Stats summary */}
          {stats && (
            <div className="grid grid-cols-3 gap-2 text-[11px]">
              <div className="p-2 rounded bg-[var(--color-surface)]">
                <div className="text-[var(--color-text-muted)]">文件数</div>
                <div className="font-semibold">{stats.totalFiles}</div>
              </div>
              <div className="p-2 rounded bg-[var(--color-surface)]">
                <div className="text-[var(--color-text-muted)]">邮件总数</div>
                <div className="font-semibold">{stats.totalMessages.toLocaleString()}</div>
              </div>
              <div className="p-2 rounded bg-[var(--color-surface)]">
                <div className="text-[var(--color-text-muted)]">总大小</div>
                <div className="font-semibold">{(stats.totalSize / 1024 / 1024).toFixed(1)} MB</div>
              </div>
            </div>
          )}

          {/* Tabs */}
          <div className="flex gap-1 border-b border-[var(--color-border)] pb-0">
            {(['search', 'import', 'manage'] as const).map((t) => (
              <button key={t} onClick={() => setActiveTab(t)}
                className={`px-2 py-1 text-xs rounded-t ${activeTab === t ? 'bg-[var(--color-surface)] border border-b-transparent border-[var(--color-border)]' : 'text-[var(--color-text-muted)] hover:text-[var(--color-text-primary)]'}`}>
                {{ search: '搜索', import: '导入', manage: '文件' }[t]}
              </button>
            ))}
          </div>

          {/* Search tab */}
          {activeTab === 'search' && (
            <div className="space-y-3">
              <div className="flex gap-2">
                <input className="flex-1 px-2 py-1 text-xs rounded bg-[var(--color-surface)] border border-[var(--color-border)] outline-none"
                  placeholder="搜索冷数据..." value={searchQuery}
                  onChange={(e) => setSearchQuery(e.target.value)}
                  onKeyDown={(e) => e.key === 'Enter' && handleSearch()} />
                <button onClick={handleSearch} disabled={loading}
                  className="px-3 py-1 text-xs rounded bg-[var(--color-accent)] hover:bg-[var(--color-accent-hover)] disabled:opacity-50">
                  搜索
                </button>
              </div>
              {searchResults.length > 0 && (
                <div className="space-y-1">
                  {searchResults.map((r) => (
                    <div key={r.messageId} className="p-2 rounded bg-[var(--color-surface)] text-xs">
                      <div className="flex justify-between">
                        <span className="font-medium truncate">{r.fromName || r.fromAddr}</span>
                        <span className="text-[10px] text-[var(--color-text-muted)]">{r.date?.slice(0, 10)}</span>
                      </div>
                      <div className="text-[var(--color-text-muted)] truncate mt-0.5">{r.subject}</div>
                      <span className="text-[10px] text-[var(--color-accent)]">{r.source === 'cold' ? '冷数据' : '热数据'}</span>
                    </div>
                  ))}
                </div>
              )}
            </div>
          )}

          {/* Import tab */}
          {activeTab === 'import' && (
            <div className="space-y-3">
              <div className="text-xs text-[var(--color-text-muted)]">
                一次性下载账户的全部历史邮件，按时间段拆分存储为独立的 SQLite 文件。已存在的邮件会自动跳过。
              </div>
              <div className="flex items-center gap-2">
                <span className="text-xs">拆分粒度:</span>
                {(['year', 'quarter', 'month'] as const).map((g) => (
                  <button key={g} onClick={() => setSelectedGranularity(g)}
                    className={`px-2 py-1 text-xs rounded ${selectedGranularity === g ? 'bg-[var(--color-accent)] text-white' : 'border border-[var(--color-border)] hover:bg-[var(--color-surface)]'}`}>
                    {{ year: '按年', quarter: '按季度', month: '按月' }[g]}
                  </button>
                ))}
              </div>
              <button onClick={handleImport} disabled={isImporting}
                className="px-3 py-1.5 text-xs rounded bg-[var(--color-accent)] hover:bg-[var(--color-accent-hover)] disabled:opacity-50">
                {isImporting ? '导入中...' : '开始导入全部历史邮件'}
              </button>
            </div>
          )}

          {/* Manage tab */}
          {activeTab === 'manage' && (
            <div className="text-xs text-[var(--color-text-muted)]">
              使用下方的文件管理器查看和管理冷数据文件。
            </div>
          )}
        </>
      )}
    </div>
  );
}
