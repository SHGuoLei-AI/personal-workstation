import { useEffect, useState } from 'react';
import { Plus, Trash2, Check, X, Edit3 } from 'lucide-react';
import { usePaStore } from '../../stores/pa-store';
import type { ScheduleEvent } from '../../../shared/types';

const emptyForm = { title: '', start_datetime: '', end_datetime: '', all_day: false, location: '', description: '', color: '#6366f1' };

export function SchedulePanel() {
  const { schedule, loading, error, fetchSchedule, createSchedule, updateSchedule, deleteSchedule } = usePaStore();
  const [selectedId, setSelectedId] = useState<number | null>(null);
  const [editingId, setEditingId] = useState<number | null>(null);
  const [showCreate, setShowCreate] = useState(false);
  const [form, setForm] = useState(emptyForm);

  useEffect(() => { fetchSchedule(); }, []);

  const selected = schedule.find((e) => e.id === selectedId) ?? null;

  const handleCreate = async () => {
    if (!form.title || !form.start_datetime) return;
    await createSchedule({ ...form, all_day: form.all_day, completed: false });
    setForm(emptyForm);
    setShowCreate(false);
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

  if (error) return <div className="p-4 text-red-400">Error: {error}</div>;

  return (
    <div className="flex h-full">
      {/* Left: Event List */}
      <div className="w-80 shrink-0 border-r border-[var(--color-border)] flex flex-col">
        <div className="flex items-center justify-between px-4 py-3 border-b border-[var(--color-border)]">
          <h2 className="text-sm font-semibold">Schedule</h2>
          <button
            onClick={() => setShowCreate(!showCreate)}
            className="flex items-center gap-1 px-2 py-1 text-xs rounded bg-[var(--color-accent)] hover:bg-[var(--color-accent-hover)]"
          >
            <Plus size={14} /> New
          </button>
        </div>

        {/* Create form */}
        {showCreate && (
          <div className="p-3 border-b border-[var(--color-border)] bg-[var(--color-surface)] space-y-2">
            <input className="w-full px-2 py-1 text-xs rounded bg-[var(--color-panel)] border border-[var(--color-border)]" placeholder="Title *"
              value={form.title} onChange={(e) => setForm({ ...form, title: e.target.value })} />
            <div className="flex gap-2">
              <input type="datetime-local" className="flex-1 px-2 py-1 text-xs rounded bg-[var(--color-panel)] border border-[var(--color-border)]"
                value={form.start_datetime} onChange={(e) => setForm({ ...form, start_datetime: e.target.value })} />
              <input type="datetime-local" className="flex-1 px-2 py-1 text-xs rounded bg-[var(--color-panel)] border border-[var(--color-border)]"
                value={form.end_datetime} onChange={(e) => setForm({ ...form, end_datetime: e.target.value })} />
            </div>
            <div className="flex items-center gap-3">
              <label className="flex items-center gap-1 text-xs text-[var(--color-text-muted)]">
                <input type="checkbox" checked={form.all_day} onChange={(e) => setForm({ ...form, all_day: e.target.checked })} />
                All day
              </label>
              <input className="flex-1 px-2 py-1 text-xs rounded bg-[var(--color-panel)] border border-[var(--color-border)]" placeholder="Location"
                value={form.location} onChange={(e) => setForm({ ...form, location: e.target.value })} />
              <input type="color" className="w-6 h-6 rounded cursor-pointer" value={form.color}
                onChange={(e) => setForm({ ...form, color: e.target.value })} />
            </div>
            <div className="flex gap-2">
              <button onClick={handleCreate} className="flex-1 py-1 text-xs rounded bg-[var(--color-accent)] hover:bg-[var(--color-accent-hover)]">Create</button>
              <button onClick={() => { setShowCreate(false); setForm(emptyForm); }} className="px-3 py-1 text-xs rounded border border-[var(--color-border)] hover:bg-[var(--color-panel)]">Cancel</button>
            </div>
          </div>
        )}

        {/* Event list */}
        <div className="flex-1 overflow-auto">
          {loading ? (
            <div className="p-4 text-xs text-[var(--color-text-muted)]">Loading...</div>
          ) : schedule.length === 0 ? (
            <div className="p-4 text-xs text-[var(--color-text-muted)]">No events yet.</div>
          ) : (
            <div className="divide-y divide-[var(--color-border)]">
              {schedule.map((e) => (
                <button
                  key={e.id}
                  onClick={() => setSelectedId(e.id)}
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

      {/* Right: Detail/Edit Panel */}
      <div className="flex-1 overflow-auto">
        {editingId && editingId === selected?.id ? (
          <div className="p-4 space-y-3 max-w-lg">
            <h3 className="text-sm font-semibold">Edit Event</h3>
            <input className="w-full px-2 py-1.5 text-sm rounded bg-[var(--color-surface)] border border-[var(--color-border)]" placeholder="Title *"
              value={form.title} onChange={(e) => setForm({ ...form, title: e.target.value })} />
            <div className="flex gap-2">
              <input type="datetime-local" className="flex-1 px-2 py-1.5 text-sm rounded bg-[var(--color-surface)] border border-[var(--color-border)]"
                value={form.start_datetime} onChange={(e) => setForm({ ...form, start_datetime: e.target.value })} />
              <input type="datetime-local" className="flex-1 px-2 py-1.5 text-sm rounded bg-[var(--color-surface)] border border-[var(--color-border)]"
                value={form.end_datetime} onChange={(e) => setForm({ ...form, end_datetime: e.target.value })} />
            </div>
            <label className="flex items-center gap-2 text-xs text-[var(--color-text-muted)]">
              <input type="checkbox" checked={form.all_day} onChange={(e) => setForm({ ...form, all_day: e.target.checked })} /> All day
            </label>
            <input className="w-full px-2 py-1.5 text-sm rounded bg-[var(--color-surface)] border border-[var(--color-border)]" placeholder="Location"
              value={form.location} onChange={(e) => setForm({ ...form, location: e.target.value })} />
            <textarea className="w-full px-2 py-1.5 text-sm rounded bg-[var(--color-surface)] border border-[var(--color-border)]" placeholder="Description" rows={3}
              value={form.description} onChange={(e) => setForm({ ...form, description: e.target.value })} />
            <div className="flex items-center gap-2">
              <span className="text-xs text-[var(--color-text-muted)]">Color:</span>
              <input type="color" className="w-8 h-7 rounded cursor-pointer" value={form.color} onChange={(e) => setForm({ ...form, color: e.target.value })} />
            </div>
            <div className="flex gap-2">
              <button onClick={handleSaveEdit} className="px-4 py-1.5 text-sm rounded bg-[var(--color-accent)] hover:bg-[var(--color-accent-hover)]">Save</button>
              <button onClick={() => { setEditingId(null); }} className="px-4 py-1.5 text-sm rounded border border-[var(--color-border)] hover:bg-[var(--color-panel)]">Cancel</button>
              <button onClick={() => { deleteSchedule(selected!.id); setSelectedId(null); setEditingId(null); }}
                className="ml-auto px-3 py-1.5 text-sm rounded text-red-400 hover:bg-red-400/10 flex items-center gap-1">
                <Trash2 size={14} /> Delete
              </button>
            </div>
          </div>
        ) : selected ? (
          <div className="p-4 max-w-lg">
            <div className="flex items-center justify-between mb-4">
              <h2 className="text-lg font-semibold">{selected.title}</h2>
              <button onClick={() => handleEdit(selected)} className="p-1.5 rounded hover:bg-[var(--color-surface)] text-[var(--color-text-muted)] hover:text-[var(--color-text-primary)]">
                <Edit3 size={16} />
              </button>
            </div>
            <div className="space-y-3 text-sm">
              <div className="flex items-center gap-2 text-[var(--color-text-secondary)]">
                <div className="w-2 h-2 rounded-full shrink-0" style={{ backgroundColor: selected.color || '#6366f1' }} />
                <span>{selected.start_datetime || selected.event_date}</span>
                {selected.end_datetime && <span> - {selected.end_datetime}</span>}
                {selected.all_day && <span className="text-xs px-1.5 py-0.5 rounded bg-[var(--color-surface)] border border-[var(--color-border)]">All day</span>}
              </div>
              {selected.location && (
                <div className="text-[var(--color-text-secondary)]">
                  <span className="text-xs text-[var(--color-text-muted)] block">Location</span>
                  {selected.location}
                </div>
              )}
              {selected.description && (
                <div className="text-[var(--color-text-secondary)]">
                  <span className="text-xs text-[var(--color-text-muted)] block">Description</span>
                  {selected.description}
                </div>
              )}
              <div className="flex items-center gap-2 pt-2">
                <button
                  onClick={() => handleToggle(selected)}
                  className={`px-3 py-1 text-xs rounded border border-[var(--color-border)] ${selected.completed ? 'text-green-400' : 'text-[var(--color-text-muted)]'}`}
                >
                  {selected.completed ? 'Completed' : 'Mark complete'}
                </button>
              </div>
            </div>
          </div>
        ) : (
          <div className="flex items-center justify-center h-full text-xs text-[var(--color-text-muted)]">
            Select an event to view details
          </div>
        )}
      </div>
    </div>
  );
}
