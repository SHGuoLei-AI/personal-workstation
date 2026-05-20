import { useState, useEffect } from 'react';
import { ArrowLeft, Search } from 'lucide-react';
import { useMailStore } from '../../stores/mail-store';
import type { ColdStoreFile } from '../../../shared/types';

export function MailColdManager() {
  const {
    accounts, selectedAccountId, selectAccount,
    coldFiles, coldStats,
    fetchColdFiles, fetchColdStats, deleteColdFile, backupColdFile, restoreColdFile,
    setViewMode,
  } = useMailStore();

  const [sortKey, setSortKey] = useState<keyof ColdStoreFile>('year');
  const [sortDir, setSortDir] = useState<'asc' | 'desc'>('desc');
  const [backupPath, setBackupPath] = useState('');

  useEffect(() => {
    if (selectedAccountId) {
      fetchColdFiles(selectedAccountId);
      fetchColdStats(selectedAccountId);
    }
  }, [selectedAccountId]);

  const files = selectedAccountId ? (coldFiles[selectedAccountId] || []) : [];
  const stats = selectedAccountId ? coldStats[selectedAccountId] : null;

  const sortedFiles = [...files].sort((a, b) => {
    const va = a[sortKey] ?? '';
    const vb = b[sortKey] ?? '';
    const cmp = va < vb ? -1 : va > vb ? 1 : 0;
    return sortDir === 'asc' ? cmp : -cmp;
  });

  const handleDelete = (fileName: string) => {
    if (!selectedAccountId) return;
    deleteColdFile(selectedAccountId, fileName);
  };

  const handleBackup = (fileName: string) => {
    if (!selectedAccountId || !backupPath) return;
    const target = `${backupPath.replace(/\\$/, '')}/${fileName}`;
    backupColdFile(selectedAccountId, fileName, target);
  };

  const formatSize = (bytes: number) => {
    if (bytes > 1024 * 1024) return `${(bytes / 1024 / 1024).toFixed(1)} MB`;
    if (bytes > 1024) return `${(bytes / 1024).toFixed(1)} KB`;
    return `${bytes} B`;
  };

  const formatSlot = (f: ColdStoreFile) => {
    if (f.month > 0) return `${f.year}/${String(f.month).padStart(2, '0')}`;
    if (f.quarter > 0) return `${f.year} Q${f.quarter}`;
    return `${f.year}`;
  };

  return (
    <div className="flex flex-col h-full p-4 space-y-4 overflow-y-auto">
      <div className="flex items-center justify-between">
        <div className="flex items-center gap-2">
          <button onClick={() => setViewMode('mail')} className="p-0.5 rounded hover:bg-[var(--color-surface)]">
            <ArrowLeft size={14} />
          </button>
          <h2 className="text-sm font-semibold">冷数据文件管理</h2>
        </div>
        <button onClick={() => setViewMode('cold')} className="flex items-center gap-1 px-2 py-1 text-xs rounded border border-[var(--color-border)] hover:bg-[var(--color-surface)]">
          <Search size={12} /> 导入搜索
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
        <div className="text-xs text-[var(--color-text-muted)]">选择一个账户</div>
      ) : (
        <>
          {/* Stats */}
          {stats && (
            <div className="flex gap-4 text-[11px] text-[var(--color-text-muted)]">
              <span>文件: {stats.totalFiles}</span>
              <span>邮件: {stats.totalMessages.toLocaleString()}</span>
              <span>大小: {formatSize(stats.totalSize)}</span>
              {stats.oldestDate && <span>最早: {stats.oldestDate.slice(0, 10)}</span>}
            </div>
          )}

          {/* Backup path input */}
          <div className="flex gap-2 items-center">
            <input className="flex-1 px-2 py-1 text-xs rounded bg-[var(--color-surface)] border border-[var(--color-border)] outline-none"
              placeholder="备份目录路径..." value={backupPath}
              onChange={(e) => setBackupPath(e.target.value)} />
            <span className="text-[10px] text-[var(--color-text-muted)]">备份前先设置路径</span>
          </div>

          {/* File table */}
          {sortedFiles.length === 0 ? (
            <div className="text-xs text-[var(--color-text-muted)]">暂无冷数据文件</div>
          ) : (
            <div className="overflow-x-auto">
              <table className="w-full text-[11px] border-collapse">
                <thead>
                  <tr className="border-b border-[var(--color-border)] text-left text-[var(--color-text-muted)]">
                    <th className="py-1 px-2 font-normal cursor-pointer" onClick={() => { setSortKey('year'); setSortDir(sortDir === 'asc' ? 'desc' : 'asc'); }}>时间段</th>
                    <th className="py-1 px-2 font-normal">邮件数</th>
                    <th className="py-1 px-2 font-normal">大小</th>
                    <th className="py-1 px-2 font-normal">日期范围</th>
                    <th className="py-1 px-2 font-normal">操作</th>
                  </tr>
                </thead>
                <tbody>
                  {sortedFiles.map((f) => (
                    <tr key={f.fileName} className="border-b border-[var(--color-border)] hover:bg-[var(--color-surface)]">
                      <td className="py-1 px-2">{formatSlot(f)}</td>
                      <td className="py-1 px-2">{f.messageCount.toLocaleString()}</td>
                      <td className="py-1 px-2">{formatSize(f.totalSize)}</td>
                      <td className="py-1 px-2 text-[10px]">
                        {f.startDate ? f.startDate.slice(0, 10) : '-'} ~ {f.endDate ? f.endDate.slice(0, 10) : '-'}
                      </td>
                      <td className="py-1 px-2">
                        <div className="flex gap-1">
                          <button onClick={() => handleBackup(f.fileName)}
                            disabled={!backupPath}
                            className="px-1 py-0.5 rounded border border-[var(--color-border)] text-[10px] hover:bg-[var(--color-surface)] disabled:opacity-30">
                            备份
                          </button>
                          <button onClick={() => handleDelete(f.fileName)}
                            className="px-1 py-0.5 rounded border border-red-300 text-[10px] text-red-500 hover:bg-red-50">
                            删除
                          </button>
                        </div>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </>
      )}
    </div>
  );
}
