import { useAppStore } from '../../stores/app-store';
import { SearchPlaceholder } from '../search/SearchPlaceholder';
import { MailPlaceholder } from '../mail/MailPlaceholder';
import { CalendarPanel } from '../calendar/CalendarPanel';
import { SchedulePanel } from '../schedule/SchedulePanel';
import { WishlistPanel } from '../wishlist/WishlistPanel';
import { CardPanel } from '../cards/CardPanel';

export function MainPanel() {
  const activeTab = useAppStore((s) => s.activeTab);

  return (
    <main className="flex-1 bg-[var(--color-panel)] overflow-hidden">
      {activeTab === 'search' && <SearchPlaceholder />}
      {activeTab === 'mail' && <MailPlaceholder />}
      {activeTab === 'calendar' && <CalendarPanel />}
      {activeTab === 'schedule' && <SchedulePanel />}
      {activeTab === 'wishlist' && <WishlistPanel />}
      {activeTab === 'cards' && <CardPanel />}
    </main>
  );
}
