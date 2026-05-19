import { Search, Mail, CalendarDays, ListTodo, Heart, CreditCard } from 'lucide-react';
import { useAppStore, type AppTab } from '../../stores/app-store';

const tabs: { id: AppTab; icon: typeof Search; label: string }[] = [
  { id: 'search', icon: Search, label: 'Search' },
  { id: 'mail', icon: Mail, label: 'Mail' },
  { id: 'calendar', icon: CalendarDays, label: 'Calendar' },
  { id: 'schedule', icon: ListTodo, label: 'Schedule' },
  { id: 'wishlist', icon: Heart, label: 'Wishlist' },
  { id: 'cards', icon: CreditCard, label: 'Cards' },
];

export function Sidebar() {
  const activeTab = useAppStore((s) => s.activeTab);
  const setActiveTab = useAppStore((s) => s.setActiveTab);

  return (
    <aside className="flex flex-col items-center w-14 bg-[var(--color-sidebar)] border-r border-[var(--color-border)] py-3 gap-1">
      {tabs.map(({ id, icon: Icon, label }) => (
        <button
          key={id}
          onClick={() => setActiveTab(id)}
          className={`flex flex-col items-center gap-0.5 p-2 rounded-lg w-11 text-[10px] transition-colors
            ${activeTab === id
              ? 'text-[var(--color-accent)] bg-[var(--color-surface)]'
              : 'text-[var(--color-text-muted)] hover:text-[var(--color-text-secondary)] hover:bg-[var(--color-surface)]'
            }`}
          title={label}
        >
          <Icon size={20} />
          <span>{label}</span>
        </button>
      ))}
    </aside>
  );
}
