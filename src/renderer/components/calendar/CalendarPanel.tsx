import { useState, useEffect, useMemo } from 'react';
import { ChevronLeft, ChevronRight } from 'lucide-react';
import { useCalendarStore } from '../../stores/calendar-store';

type ViewMode = 'month' | 'week' | 'day';

const DAYS = ['日', '一', '二', '三', '四', '五', '六'];
const VIEW_LABELS: Record<ViewMode, string> = { month: '月', week: '周', day: '日' };
const HOURS = Array.from({ length: 24 }, (_, i) => i);

function getMonthDays(year: number, month: number) {
  const firstDay = new Date(year, month, 1).getDay();
  const daysInMonth = new Date(year, month + 1, 0).getDate();
  const daysInPrev = new Date(year, month, 0).getDate();
  const weeks: (Date | null)[][] = [];
  let week: (Date | null)[] = [];

  for (let i = firstDay - 1; i >= 0; i--) {
    week.push(new Date(year, month - 1, daysInPrev - i));
  }
  for (let d = 1; d <= daysInMonth; d++) {
    week.push(new Date(year, month, d));
    if (week.length === 7) { weeks.push(week); week = []; }
  }
  if (week.length > 0) {
    let next = 1;
    while (week.length < 7) { week.push(new Date(year, month + 1, next++)); }
    weeks.push(week);
  }
  return weeks;
}

function getWeekDays(date: Date) {
  const start = new Date(date);
  start.setDate(start.getDate() - start.getDay());
  return Array.from({ length: 7 }, (_, i) => {
    const d = new Date(start);
    d.setDate(d.getDate() + i);
    return d;
  });
}

function fmtDate(d: Date) { return d.toISOString().slice(0, 10); }

export function CalendarPanel() {
  const { events: schedule, fetchEvents: fetchSchedule } = useCalendarStore();
  const [view, setView] = useState<ViewMode>('month');
  const [cursor, setCursor] = useState(new Date());
  const [selectedDate, setSelectedDate] = useState<string | null>(null);

  useEffect(() => {
    fetchSchedule();
  }, []);

  const eventsByDate = useMemo(() => {
    const map: Record<string, typeof schedule> = {};
    for (const e of schedule) {
      const d = e.start_datetime ? e.start_datetime.slice(0, 10) : e.event_date;
      if (d) (map[d] ??= []).push(e);
    }
    return map;
  }, [schedule]);

  const selectedEvents = selectedDate ? (eventsByDate[selectedDate] ?? []) : [];

  const goPrev = () => {
    setCursor((c) => {
      const n = new Date(c);
      if (view === 'month') n.setMonth(n.getMonth() - 1);
      else n.setDate(n.getDate() - (view === 'week' ? 7 : 1));
      return n;
    });
  };
  const goNext = () => {
    setCursor((c) => {
      const n = new Date(c);
      if (view === 'month') n.setMonth(n.getMonth() + 1);
      else n.setDate(n.getDate() + (view === 'week' ? 7 : 1));
      return n;
    });
  };
  const goToday = () => setCursor(new Date());

  const titleStr = view === 'month'
    ? cursor.toLocaleString('default', { month: 'long', year: 'numeric' })
    : view === 'week'
      ? (() => {
          const week = getWeekDays(cursor);
          return `${week[0].toLocaleString('default', { month: 'short', day: 'numeric' })} - ${week[6].toLocaleString('default', { month: 'short', day: 'numeric', year: 'numeric' })}`;
        })()
      : cursor.toLocaleString('default', { month: 'long', day: 'numeric', year: 'numeric' });

  return (
    <div className="flex flex-col h-full">
      {/* Navigation */}
      <div className="flex items-center justify-between px-4 py-2 border-b border-[var(--color-border)]">
        <div className="flex items-center gap-2">
          <button onClick={goPrev} className="p-1 rounded hover:bg-[var(--color-surface)] text-[var(--color-text-muted)] hover:text-[var(--color-text-primary)]"><ChevronLeft size={18} /></button>
          <button onClick={goToday} className="px-2 py-0.5 text-xs rounded border border-[var(--color-border)] hover:bg-[var(--color-surface)] text-[var(--color-text-secondary)]">今天</button>
          <button onClick={goNext} className="p-1 rounded hover:bg-[var(--color-surface)] text-[var(--color-text-muted)] hover:text-[var(--color-text-primary)]"><ChevronRight size={18} /></button>
          <h2 className="text-sm font-semibold ml-2">{titleStr}</h2>
        </div>
        <div className="flex rounded bg-[var(--color-surface)] border border-[var(--color-border)] overflow-hidden">
          {(Object.entries(VIEW_LABELS) as [ViewMode, string][]).map(([v, label]) => (
            <button
              key={v}
              onClick={() => setView(v)}
              className={`px-3 py-1 text-xs ${
                view === v
                  ? 'bg-[var(--color-accent)] text-white'
                  : 'text-[var(--color-text-muted)] hover:text-[var(--color-text-secondary)]'
              }`}
            >{label}</button>
          ))}
        </div>
      </div>

      {/* Content */}
      <div className="flex flex-1 overflow-hidden">
        <div className="flex-1 overflow-auto">
          {/* Month View */}
          {view === 'month' && (
            <div className="flex flex-col h-full">
              <div className="grid grid-cols-7 border-b border-[var(--color-border)]">
                {DAYS.map((d) => (
                  <div key={d} className="text-center text-xs font-medium text-[var(--color-text-muted)] py-1.5 border-r border-[var(--color-border)] last:border-r-0">{d}</div>
                ))}
              </div>
              <div className="flex-1 flex flex-col">
                {getMonthDays(cursor.getFullYear(), cursor.getMonth()).map((week, wi) => (
                  <div key={wi} className="flex-1 grid grid-cols-7 min-h-0">
                    {week.map((d, di) => {
                      if (!d) return <div key={di} className="border-r border-b border-[var(--color-border)] last:border-r-0" />;
                      const ds = fmtDate(d);
                      const isOtherMonth = d.getMonth() !== cursor.getMonth();
                      const isToday = ds === fmtDate(new Date());
                      const events = eventsByDate[ds] ?? [];
                      const isSelected = ds === selectedDate;
                      return (
                        <button
                          key={di}
                          onClick={() => setSelectedDate(ds)}
                          className={`border-r border-b border-[var(--color-border)] last:border-r-0 p-1 text-left flex flex-col gap-0.5 min-h-0 overflow-hidden
                            ${isSelected ? 'bg-[var(--color-surface)] ring-1 ring-[var(--color-accent)]' : ''}`}
                        >
                          <span className={`text-xs w-6 h-6 flex items-center justify-center rounded-full shrink-0
                            ${isToday ? 'bg-[var(--color-accent)] text-white' : isOtherMonth ? 'text-[var(--color-text-muted)]/40' : 'text-[var(--color-text-secondary)]'}`}
                          >{d.getDate()}</span>
                          {events.slice(0, 3).map((e) => (
                            <div key={e.id} className="text-[10px] leading-tight truncate px-1 py-0.5 rounded" style={{ backgroundColor: e.color + '30', color: e.color }}>
                              {e.title}
                            </div>
                          ))}
                          {events.length > 3 && <span className="text-[10px] text-[var(--color-text-muted)]">+{events.length - 3} 更多</span>}
                        </button>
                      );
                    })}
                  </div>
                ))}
              </div>
            </div>
          )}

          {/* Week View */}
          {view === 'week' && (
            <div className="flex-1 overflow-auto">
              <div className="grid grid-cols-[3rem_repeat(7,1fr)]">
                <div className="sticky top-0 z-10 bg-[var(--color-panel)] border-b border-[var(--color-border)] border-r border-[var(--color-border)]" />
                {getWeekDays(cursor).map((d) => {
                  const ds = fmtDate(d);
                  const isToday = ds === fmtDate(new Date());
                  return (
                    <button
                      key={ds}
                      onClick={() => setSelectedDate(ds)}
                      className={`sticky top-0 z-10 bg-[var(--color-panel)] text-center py-1.5 border-b border-r border-[var(--color-border)] last:border-r-0 text-xs
                        ${isToday ? 'text-[var(--color-accent)] font-bold' : 'text-[var(--color-text-muted)]'}`}
                    >
                      <div>{DAYS[d.getDay()]}</div>
                      <div className={`text-sm w-7 h-7 rounded-full mx-auto flex items-center justify-center ${isToday ? 'bg-[var(--color-accent)] text-white' : ''}`}>{d.getDate()}</div>
                    </button>
                  );
                })}
                {HOURS.map((h) => (
                  <>
                    <div key={`t${h}`} className="text-[10px] text-right pr-2 pt-0 text-[var(--color-text-muted)]">{String(h).padStart(2, '0')}:00</div>
                    {Array.from({ length: 7 }).map((_, di) => (
                      <div key={`c${h}_${di}`} className="h-12 border-r border-b border-[var(--color-border)] last:border-r-0" />
                    ))}
                  </>
                ))}
              </div>
            </div>
          )}

          {/* Day View */}
          {view === 'day' && (
            <div className="flex-1 overflow-auto">
              <div className="sticky top-0 z-10 bg-[var(--color-panel)] text-center py-2 text-sm border-b border-[var(--color-border)]">
                <span className="text-[var(--color-text-muted)]">{DAYS[cursor.getDay()]}</span>
              </div>
              <div className="grid grid-cols-[3rem_1fr]">
                {HOURS.map((h) => (
                  <>
                      <div key={`t${h}`} className="text-[10px] text-right pr-2 pt-0 text-[var(--color-text-muted)]">{String(h).padStart(2, '0')}:00</div>
                      <div key={`c${h}`} className="h-12 border-r border-b border-[var(--color-border)]" />
                    </>
                  ))}
                </div>
            </div>
          )}
        </div>

        {/* Selected date detail sidebar */}
        {selectedDate && selectedEvents.length > 0 && (
          <div className="w-64 shrink-0 border-l border-[var(--color-border)] p-3 overflow-auto">
            <h3 className="text-xs font-semibold text-[var(--color-text-secondary)] mb-2">{selectedDate}</h3>
            <div className="space-y-2">
              {selectedEvents.map((e) => (
                <div key={e.id} className="p-2 rounded bg-[var(--color-surface)] border border-[var(--color-border)]">
                  <div className="flex items-center gap-1.5">
                    <div className="w-1.5 h-1.5 rounded-full shrink-0" style={{ backgroundColor: e.color || '#6366f1' }} />
                    <span className="text-xs font-medium">{e.title}</span>
                  </div>
                  <div className="text-[10px] text-[var(--color-text-muted)] mt-0.5">
                    {e.start_datetime?.slice(11, 16) || e.event_time}
                    {e.end_datetime && ` - ${e.end_datetime.slice(11, 16)}`}
                    {e.location && ` · ${e.location}`}
                  </div>
                </div>
              ))}
            </div>
          </div>
        )}
      </div>
    </div>
  );
}
