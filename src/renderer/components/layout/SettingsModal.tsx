import { useState, useEffect } from 'react';
import { X, Check } from 'lucide-react';

interface Props {
  onClose: () => void;
}

export function SettingsModal({ onClose }: Props) {
  const [paUrl, setPaUrl] = useState('');
  const [mode, setMode] = useState<'local' | 'remote'>('local');
  const [caldavUrl, setCaldavUrl] = useState('');
  const [caldavUser, setCaldavUser] = useState('');
  const [caldavPass, setCaldavPass] = useState('');
  const [paRefresh, setPaRefresh] = useState(0);
  const [calRefresh, setCalRefresh] = useState(0);
  const [saved, setSaved] = useState(false);

  useEffect(() => {
    window.electronAPI.getSettings().then((s) => {
      if (s.paUrl && s.paUrl !== 'http://localhost:8090') {
        setMode('remote');
        setPaUrl(s.paUrl);
      }
      if (s.caldavUrl) setCaldavUrl(s.caldavUrl);
      if (s.caldavUser) setCaldavUser(s.caldavUser);
      if (s.caldavPass) setCaldavPass(s.caldavPass);
      if (s.paRefreshInterval) setPaRefresh(s.paRefreshInterval);
      if (s.calendarRefreshInterval) setCalRefresh(s.calendarRefreshInterval);
    }).catch(() => {});
  }, []);

  const handleSave = async () => {
    const url = mode === 'local' ? '' : paUrl;
    await window.electronAPI.updateSettings({
      paUrl: url,
      caldavUrl: caldavUrl.trim(),
      caldavUser: caldavUser.trim(),
      caldavPass: caldavPass,
      paRefreshInterval: paRefresh,
      calendarRefreshInterval: calRefresh,
    });
    setSaved(true);
    setTimeout(() => onClose(), 600);
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/40">
      <div className="bg-[var(--color-panel)] rounded-lg shadow-xl w-96 border border-[var(--color-border)] max-h-[85vh] overflow-y-auto">
        <div className="flex items-center justify-between px-4 py-3 border-b border-[var(--color-border)]">
          <span className="text-sm font-semibold text-[var(--color-text-primary)]">设置</span>
          <button onClick={onClose} className="p-0.5 rounded hover:bg-[var(--color-surface)] text-[var(--color-text-muted)]">
            <X size={14} />
          </button>
        </div>

        <div className="px-4 py-3 space-y-3">
          {/* PA Server */}
          <div>
            <span className="text-xs font-medium text-[var(--color-text-secondary)]">PA 服务器</span>
            <div className="mt-2 flex gap-3">
              <label className="flex items-center gap-1.5 text-xs cursor-pointer">
                <input
                  type="radio"
                  name="paMode"
                  checked={mode === 'local'}
                  onChange={() => setMode('local')}
                  className="accent-[var(--color-accent)]"
                />
                <span className="text-[var(--color-text-primary)]">Local</span>
              </label>
              <label className="flex items-center gap-1.5 text-xs cursor-pointer">
                <input
                  type="radio"
                  name="paMode"
                  checked={mode === 'remote'}
                  onChange={() => setMode('remote')}
                  className="accent-[var(--color-accent)]"
                />
                <span className="text-[var(--color-text-primary)]">Remote</span>
              </label>
            </div>
          </div>

          {mode === 'remote' && (
            <div>
              <span className="text-xs text-[var(--color-text-muted)]">Remote 地址</span>
              <input
                type="text"
                value={paUrl}
                onChange={(e) => setPaUrl(e.target.value)}
                placeholder="http://helix-peak.com:8090"
                className="w-full mt-1 px-2 py-1.5 text-xs bg-[var(--color-surface)] border border-[var(--color-border)] rounded text-[var(--color-text-primary)] placeholder:text-[var(--color-text-muted)] focus:outline-none focus:border-[var(--color-accent)]"
              />
            </div>
          )}

          {mode === 'local' && (
            <p className="text-[11px] text-[var(--color-text-muted)]">
              使用本地 PA 服务 (localhost:8090)
            </p>
          )}

          {/* Auto-refresh */}
          <div className="border-t border-[var(--color-border)] pt-3">
            <span className="text-xs font-medium text-[var(--color-text-secondary)]">自动刷新</span>
            <div className="mt-2 space-y-2">
              <div className="flex items-center justify-between">
                <span className="text-xs text-[var(--color-text-muted)]">PA 数据刷新间隔</span>
                <select
                  value={paRefresh}
                  onChange={(e) => setPaRefresh(Number(e.target.value))}
                  className="px-2 py-1 text-xs bg-[var(--color-surface)] border border-[var(--color-border)] rounded text-[var(--color-text-primary)] focus:outline-none focus:border-[var(--color-accent)]"
                >
                  <option value={0}>关闭</option>
                  <option value={60}>1 分钟</option>
                  <option value={300}>5 分钟</option>
                  <option value={600}>10 分钟</option>
                  <option value={1800}>30 分钟</option>
                  <option value={3600}>1 小时</option>
                </select>
              </div>
              <div className="flex items-center justify-between">
                <span className="text-xs text-[var(--color-text-muted)]">日历数据刷新间隔</span>
                <select
                  value={calRefresh}
                  onChange={(e) => setCalRefresh(Number(e.target.value))}
                  className="px-2 py-1 text-xs bg-[var(--color-surface)] border border-[var(--color-border)] rounded text-[var(--color-text-primary)] focus:outline-none focus:border-[var(--color-accent)]"
                >
                  <option value={0}>关闭</option>
                  <option value={60}>1 分钟</option>
                  <option value={300}>5 分钟</option>
                  <option value={600}>10 分钟</option>
                  <option value={1800}>30 分钟</option>
                  <option value={3600}>1 小时</option>
                </select>
              </div>
            </div>
          </div>

          {/* CalDAV */}
          <div className="border-t border-[var(--color-border)] pt-3">
            <span className="text-xs font-medium text-[var(--color-text-secondary)]">日历服务器 (CalDAV)</span>
            <div className="mt-2 space-y-2">
              <input
                type="text"
                value={caldavUrl}
                onChange={(e) => setCaldavUrl(e.target.value)}
                placeholder="服务器地址"
                className="w-full px-2 py-1.5 text-xs bg-[var(--color-surface)] border border-[var(--color-border)] rounded text-[var(--color-text-primary)] placeholder:text-[var(--color-text-muted)] focus:outline-none focus:border-[var(--color-accent)]"
              />
              <input
                type="text"
                value={caldavUser}
                onChange={(e) => setCaldavUser(e.target.value)}
                placeholder="用户名"
                className="w-full px-2 py-1.5 text-xs bg-[var(--color-surface)] border border-[var(--color-border)] rounded text-[var(--color-text-primary)] placeholder:text-[var(--color-text-muted)] focus:outline-none focus:border-[var(--color-accent)]"
              />
              <input
                type="password"
                value={caldavPass}
                onChange={(e) => setCaldavPass(e.target.value)}
                placeholder="密码"
                className="w-full px-2 py-1.5 text-xs bg-[var(--color-surface)] border border-[var(--color-border)] rounded text-[var(--color-text-primary)] placeholder:text-[var(--color-text-muted)] focus:outline-none focus:border-[var(--color-accent)]"
              />
            </div>
          </div>

          <button
            onClick={handleSave}
            className={`w-full flex items-center justify-center gap-1 px-3 py-1.5 text-xs rounded transition-colors
              ${saved
                ? 'bg-green-600 text-white'
                : 'bg-[var(--color-accent)] text-white hover:opacity-90'
              }`}
          >
            {saved ? (
              <><Check size={12} /> 已保存</>
            ) : '保存'}
          </button>
        </div>
      </div>
    </div>
  );
}
