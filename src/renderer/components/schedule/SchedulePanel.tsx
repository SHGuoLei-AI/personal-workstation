import { useEffect, useState } from 'react';
import { Plus, Trash2, Check, Edit3 } from 'lucide-react';
import { useCalendarStore } from '../../stores/calendar-store';
import type { ScheduleEvent } from '../../../shared/types';

const emptyForm = { title: '', start_datetime: '', end_datetime: '', all_day: false, location: '', description: '', color: '#6366f1' };

function isExpired(e: ScheduleEvent): boolean {
  const today = new Date().toISOString().split('T')[0];
  const endDate = (e.end_datetime || e.start_datetime || e.event_date || '').slice(0, 10);
  return endDate < today;
}

export function SchedulePanel() {
  const { events: schedule, loading, error, fetchEvents: fetchSchedule, createEvent: createSchedule, updateEvent: updateSchedule, deleteEvent: deleteSchedule } = useCalendarStore();
  const [selectedId, setSelectedId] = useState<number | null>(null);
  const [editingId, setEditingId] = useState<number | null>(null);
  const [creating, setCreating] = useState(false);
  const [form, setForm] = useState(emptyForm);
  const [hideDone, setHideDone] = useState(false);

  useEffect(() => { fetchSchedule(); }, []);

  useEffect(() => {
    window.electronAPI.getSettings().then((s) => {
      setHideDone(s.hideDoneSchedule ?? false);
    }).catch(() => {});
  }, []);

  const visible = hideDone
    ? schedule.filter((e) => !e.completed && !isExpired(e))
    : schedule;

  const selected = schedule.find((e) => e.id === selectedId) ?? null;

  const handleCreate = async () => {
    if (!form.title || !form.start_datetime) return;
    const item = await createSchedule({ ...form, all_day: form.all_day, completed: false });
    setForm(emptyForm);
    setCreating(false);
    setSelectedId(item.id);
  };

  const handleToggle = async (e: ScheduleEvent) => {
    await updateSchedule(e.id, { completed: !e.completed });
  };

  const handleEdit = (e: ScheduleEvent) => {
    setEditingId(e.id);
    setForm({
      title: e.title,
      start_datetime: e.start_datetime || '',
      end_datetime: e.end_datetime || '',
      all_day: e.all_day,
      location: e.location || '',
      description: e.description || '',
      color: e.color || '#6366f1',
    });
  };

  const handleSaveEdit = async () => {
    if (editingId == null || !form.title) return;
    await updateSchedule(editingId, form);
    setEditingId(null);
    setForm(emptyForm);
  };

  const handleCancel = () => {
    setEditingId(null);
    setCreating(false);
    setForm(emptyForm);
  };

  if (error) return <div className="p-4 text-red-400">错误: {error}</div>;

  return (
    <div className="flex h-full">
      <div className="w-80 shrink-0 border-r border-[var(--color-border)] flex flex-col">
        <div className="px-4 py-3 border-b border-[var(--color-border)] space-y-2">
          <div className="flex items-center justify-between">
            <h2 className="text-sm font-semibold">日程</h2>
            <button
              onClick={() => { setCreating(true); setEditingId(null); setSelectedId(null); setForm(emptyForm); }}
              className="flex items-center gap-1 px-2 py-1 text-xs rounded bg-[var(--color-accent)] hover:bg-[var(--color-accent-hover)]"
            >
              <Plus size={14} /> 新建
            </button>
          </div>
          <label className="flex items-center gap-1.5 text-[11px] text-[var(--color-text-muted)] cursor-pointer select-none">
            <input
              type="checkbox"
              checked={hideDone}
              onChange={(e) => { setHideDone(e.target.checked); window.electronAPI.updateSettings({ hideDoneSchedule: e.target.checked }).catch(() => {}); }}
              className="accent-[var(--color-accent)]"
            />
            隐藏已完成/过期
          </label>
        </div>

        <div className="flex-1 overflow-auto">
          {loading ? (
            <div className="p-4 text-xs text-[var(--color-text-muted)]">加载中...</div>
          ) : visible.length === 0 ? (
            <div className="p-4 text-xs text-[var(--color-text-muted)]">{schedule.length === 0 ? '暂无日程' : '没有待完成的日程'}</div>
          ) : (
            <div className="divide-y divide-[var(--color-border)]">
              {visible.map((e) => (
                <button
                  key={e.id}
                  onClick={() => { setSelectedId(e.id); setEditingId(null); setCreating(false); }}
                  className={`w-full text-left p-3 flex items-start gap-2 transition-colors
                    ${selectedId === e.id ? 'bg-[var(--color-surface)]' : 'hover:bg-[var(--color-surface)]'}
                    ${e.completed ? 'opacity-50' : ''}`}
                >
                  <div className="w-1 h-6 rounded-full shrink-0 mt-0.5" style={{ backgroundColor: e.color || '#6366f1' }} />
                  <div onClick={(ev) => { ev.stopPropagation(); handleToggle(e); }} className="shrink-0 mt-0.5 cursor-pointer">
                    {e.completed
                      ? <Check size={16} className="text-green-400" />
                      : <div className="w-4 h-4 rounded border border-[var(--color-border)]" />
                    }
                  </div>
                  <div className="flex-1 min-w-0">
                    <div className={`text-xs font-medium ${e.completed ? 'line-through' : ''}`}>{e.title}</div>
                    <div className="text-[10px] text-[var(--color-text-muted)]">
                      {(e.start_datetime || e.event_date)} {e.location && `· ${e.location}`}
                    </div>
                  </div>
                </button>
              ))}
            </div>
          )}
        </div>
      </div>

      <div className="flex-1 overflow-auto">
        {creating ? (
          <div className="p-4 space-y-3">
            <h3 className="text-sm font-semibold">新建日程</h3>
            <input className="w-full px-2 py-1.5 text-sm rounded bg-[var(--color-surface)] border border-[var(--color-border)] outline-none focus:border-[var(--color-accent)]"
              placeholder="标题 *" value={form.title} onChange={(e) => setForm({ ...form, title: e.target.value })} />
            <div className="flex gap-2">
              <input type="datetime-local" className="flex-1 px-2 py-1.5 text-sm rounded bg-[var(--color-surface)] border border-[var(--color-border)] outline-none focus:border-[var(--color-accent)]"
                value={form.start_datetime} onChange={(e) => setForm({ ...form, start_datetime: e.target.value })} />
              <input type="datetime-local" className="flex-1 px-2 py-1.5 text-sm rounded bg-[var(--color-surface)] border border-[var(--color-border)] outline-none focus:border-[var(--color-accent)]"
                value={form.end_datetime} onChange={(e) => setForm({ ...form, end_datetime: e.target.value })} />
            </div>
            <div className="flex items-center gap-3">
              <label className="flex items-center gap-1 text-xs text-[var(--color-text-muted)]">
                <input type="checkbox" checked={form.all_day} onChange={(e) => setForm({ ...form, all_day: e.target.checked })} /> 全天
              </label>
              <input className="flex-1 px-2 py-1.5 text-sm rounded bg-[var(--color-surface)] border border-[var(--color-border)] outline-none focus:border-[var(--color-accent)]"
                placeholder="地点" value={form.location} onChange={(e) => setForm({ ...form, location: e.target.value })} />
              <input type="color" className="w-7 h-7 rounded cursor-pointer border border-[var(--color-border)]" value={form.color}
                onChange={(e) => setForm({ ...form, color: e.target.value })} />
            </div>
            <textarea className="w-full px-2 py-1.5 text-sm rounded bg-[var(--color-surface)] border border-[var(--color-border)] outline-none focus:border-[var(--color-accent)]"
              placeholder="描述" rows={4} value={form.description} onChange={(e) => setForm({ ...form, description: e.target.value })} />
            <div className="flex gap-2">
              <button onClick={handleCreate} className="flex items-center gap-1 px-4 py-1.5 text-sm rounded bg-[var(--color-accent)] hover:bg-[var(--color-accent-hover)]">
                <Plus size={14} /> 创建
              </button>
              <button onClick={handleCancel} className="px-4 py-1.5 text-sm rounded border border-[var(--color-border)] hover:bg-[var(--color-panel)]">取消</button>
            </div>
          </div>
        ) : editingId && editingId === selected?.id ? (
          <div className="p-4 space-y-3">
            <h3 className="text-sm font-semibold">编辑日程</h3>
            <input className="w-full px-2 py-1.5 text-sm rounded bg-[var(--color-surface)] border border-[var(--color-border)] outline-none focus:border-[var(--color-accent)]"
              placeholder="标题 *" value={form.title} onChange={(e) => setForm({ ...form, title: e.target.value })} />
            <div className="flex gap-2">
              <input type="datetime-local" className="flex-1 px-2 py-1.5 text-sm rounded bg-[var(--color-surface)] border border-[var(--color-border)] outline-none focus:border-[var(--color-accent)]"
                value={form.start_datetime} onChange={(e) => setForm({ ...form, start_datetime: e.target.value })} />
              <input type="datetime-local" className="flex-1 px-2 py-1.5 text-sm rounded bg-[var(--color-surface)] border border-[var(--color-border)] outline-none focus:border-[var(--color-accent)]"
                value={form.end_datetime} onChange={(e) => setForm({ ...form, end_datetime: e.target.value })} />
            </div>
            <label className="flex items-center gap-2 text-xs text-[var(--color-text-muted)]">
              <input type="checkbox" checked={form.all_day} onChange={(e) => setForm({ ...form, all_day: e.target.checked })} /> 全天
            </label>
            <input className="w-full px-2 py-1.5 text-sm rounded bg-[var(--color-surface)] border border-[var(--color-border)] outline-none focus:border-[var(--color-accent)]"
              placeholder="地点" value={form.location} onChange={(e) => setForm({ ...form, location: e.target.value })} />
            <textarea className="w-full px-2 py-1.5 text-sm rounded bg-[var(--color-surface)] border border-[var(--color-border)] outline-none focus:border-[var(--color-accent)]"
              placeholder="描述" rows={4} value={form.description} onChange={(e) => setForm({ ...form, description: e.target.value })} />
            <div className="flex items-center gap-2">
              <span className="text-xs text-[var(--color-text-muted)]">颜色:</span>
              <input type="color" className="w-8 h-7 rounded cursor-pointer" value={form.color} onChange={(e) => setForm({ ...form, color: e.target.value })} />
            </div>
            <div className="flex gap-2">
              <button onClick={handleSaveEdit} className="flex items-center gap-1 px-4 py-1.5 text-sm rounded bg-[var(--color-accent)] hover:bg-[var(--color-accent-hover)]">
                <Check size={14} /> 保存
              </button>
              <button onClick={handleCancel} className="px-4 py-1.5 text-sm rounded border border-[var(--color-border)] hover:bg-[var(--color-panel)]">取消</button>
              <button onClick={() => { deleteSchedule(selected!.id); setSelectedId(null); setEditingId(null); }}
                className="ml-auto flex items-center gap-1 px-3 py-1.5 text-sm rounded text-red-400 hover:bg-red-400/10">
                <Trash2 size={14} /> 删除
              </button>
            </div>
          </div>
        ) : selected ? (
          <div className="p-4">
            <div className="flex items-center justify-between mb-4">
              <div className="flex items-center gap-2">
                <button
                  onClick={() => handleToggle(selected)}
                  className={`px-2 py-0.5 text-xs rounded border border-[var(--color-border)] ${selected.completed ? 'text-green-400' : 'text-[var(--color-text-muted)]'}`}
                >
                  {selected.completed ? '已完成' : '标记完成'}
                </button>
                <h2 className="text-lg font-semibold">{selected.title}</h2>
              </div>
              <button onClick={() => handleEdit(selected)} className="p-1.5 rounded hover:bg-[var(--color-surface)] text-[var(--color-text-muted)] hover:text-[var(--color-text-primary)]">
                <Edit3 size={16} />
              </button>
            </div>
            <div className="space-y-3 text-sm">
              <div className="flex items-center gap-2 text-[var(--color-text-secondary)]">
                <div className="w-2 h-2 rounded-full shrink-0" style={{ backgroundColor: selected.color || '#6366f1' }} />
                <span>{selected.start_datetime || selected.event_date}</span>
                {selected.end_datetime && <span> - {selected.end_datetime}</span>}
                {selected.all_day && <span className="text-xs px-1.5 py-0.5 rounded bg-[var(--color-surface)] border border-[var(--color-border)]">全天</span>}
              </div>
              {selected.location && (
                <div className="text-[var(--color-text-secondary)]">
                  <span className="text-xs text-[var(--color-text-muted)] block">地点</span>
                  {selected.location}
                </div>
              )}
              {selected.description && (
                <div className="text-[var(--color-text-secondary)]">
                  <span className="text-xs text-[var(--color-text-muted)] block">描述</span>
                  <p className="whitespace-pre-wrap bg-[var(--color-surface)] rounded p-3 border border-[var(--color-border)]">{selected.description}</p>
                </div>
              )}
            </div>
          </div>
        ) : (
          <div className="flex items-center justify-center h-full text-xs text-[var(--color-text-muted)]">
            选择日程查看详情
          </div>
        )}
      </div>
    </div>
  );
}
