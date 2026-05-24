import { useState } from 'react';
import { Search, Mail, CalendarDays, ListTodo, Heart, CreditCard, Settings } from 'lucide-react';
import { useAppStore, type AppTab } from '../../stores/app-store';
import { SettingsModal } from './SettingsModal';
import { Tooltip } from './Tooltip';

const tabs: { id: AppTab; icon: typeof Search; label: string }[] = [
  { id: 'search', icon: Search, label: '搜索' },
  { id: 'mail', icon: Mail, label: '邮件' },
  { id: 'calendar', icon: CalendarDays, label: '日历' },
  { id: 'schedule', icon: ListTodo, label: '日程' },
  { id: 'wishlist', icon: Heart, label: '心愿' },
  { id: 'cards', icon: CreditCard, label: '卡片' },
];

export function Sidebar() {
  const activeTab = useAppStore((s) => s.activeTab);
  const setActiveTab = useAppStore((s) => s.setActiveTab);
  const [showSettings, setShowSettings] = useState(false);

  return (
    <aside className="flex flex-col items-center w-14 bg-[var(--color-sidebar)] border-r border-[var(--color-border)] py-3 gap-1">
      {tabs.map(({ id, icon: Icon, label }) => (
        <Tooltip key={id} text={label}>
          <button
            onClick={() => setActiveTab(id)}
            className={`p-2.5 rounded-lg w-12 h-12 flex items-center justify-center transition-colors
              ${activeTab === id
                ? 'text-[var(--color-accent)] bg-[var(--color-surface)]'
                : 'text-[var(--color-text-muted)] hover:text-[var(--color-text-secondary)] hover:bg-[var(--color-surface)]'
              }`}
          >
            <Icon size={22} />
          </button>
        </Tooltip>
      ))}

      <div className="flex-1" />

      <Tooltip text="设置">
        <button
          onClick={() => setShowSettings(true)}
          className="p-2.5 rounded-lg w-12 h-12 flex items-center justify-center text-[var(--color-text-muted)] hover:text-[var(--color-text-secondary)] hover:bg-[var(--color-surface)] transition-colors"
        >
          <Settings size={22} />
        </button>
      </Tooltip>

      {showSettings && <SettingsModal onClose={() => setShowSettings(false)} />}
    </aside>
  );
}
