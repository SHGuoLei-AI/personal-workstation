import { useEffect, useState } from 'react';
import { Plus, Trash2, ExternalLink } from 'lucide-react';
import { usePaStore } from '../../stores/pa-store';
import type { WishlistItem } from '../../../shared/types';

const statusColors: Record<string, string> = {
  pending: '#71717a',
  planning: '#eab308',
  in_progress: '#3b82f6',
  completed: '#22c55e',
  cancelled: '#ef4444',
};

const priorityLabels: Record<number, string> = { 1: 'P1', 2: 'P2', 3: 'P3', 4: 'P4' };

export function WishlistPanel() {
  const { wishlist, loading, error, fetchWishlist, createWishlist, updateWishlist, deleteWishlist } = usePaStore();
  const [showForm, setShowForm] = useState(false);
  const [form, setForm] = useState({ title: '', description: '', url: '', priority: 3, category: '', estimated_cost: 0 });

  useEffect(() => { fetchWishlist(); }, []);

  const handleCreate = async () => {
    if (!form.title) return;
    await createWishlist(form);
    setForm({ title: '', description: '', url: '', priority: 3, category: '', estimated_cost: 0 });
    setShowForm(false);
  };

  const handleStatusChange = async (item: WishlistItem, status: WishlistItem['status']) => {
    await updateWishlist(item.id, { status });
  };

  if (error) return <div className="p-4 text-red-400">Error: {error}</div>;

  return (
    <div className="p-4">
      <div className="flex items-center justify-between mb-4">
        <h2 className="text-lg font-semibold">Wishlist</h2>
        <button
          onClick={() => setShowForm(!showForm)}
          className="flex items-center gap-1 px-3 py-1.5 text-sm rounded-lg bg-[var(--color-accent)] hover:bg-[var(--color-accent-hover)] transition-colors"
        >
          <Plus size={16} /> New
        </button>
      </div>

      {showForm && (
        <div className="mb-4 p-4 rounded-lg bg-[var(--color-surface)] border border-[var(--color-border)] space-y-3">
          <input className="w-full px-3 py-1.5 rounded bg-[var(--color-panel)] border border-[var(--color-border)] text-sm"
            placeholder="Title *" value={form.title}
            onChange={(e) => setForm({ ...form, title: e.target.value })} />
          <div className="flex gap-3">
            <select className="flex-1 px-3 py-1.5 rounded bg-[var(--color-panel)] border border-[var(--color-border)] text-sm"
              value={form.priority} onChange={(e) => setForm({ ...form, priority: Number(e.target.value) })}>
              {[1, 2, 3, 4].map((p) => <option key={p} value={p}>P{p}</option>)}
            </select>
            <input className="flex-1 px-3 py-1.5 rounded bg-[var(--color-panel)] border border-[var(--color-border)] text-sm"
              placeholder="Category" value={form.category}
              onChange={(e) => setForm({ ...form, category: e.target.value })} />
          </div>
          <input className="w-full px-3 py-1.5 rounded bg-[var(--color-panel)] border border-[var(--color-border)] text-sm"
            placeholder="URL" value={form.url}
            onChange={(e) => setForm({ ...form, url: e.target.value })} />
          <textarea className="w-full px-3 py-1.5 rounded bg-[var(--color-panel)] border border-[var(--color-border)] text-sm"
            placeholder="Description" rows={2} value={form.description}
            onChange={(e) => setForm({ ...form, description: e.target.value })} />
          <button onClick={handleCreate} className="px-4 py-1.5 text-sm rounded bg-[var(--color-accent)] hover:bg-[var(--color-accent-hover)]">Save</button>
        </div>
      )}

      {loading ? (
        <div className="text-sm text-[var(--color-text-muted)]">Loading...</div>
      ) : wishlist.length === 0 ? (
        <div className="text-sm text-[var(--color-text-muted)]">No items yet.</div>
      ) : (
        <div className="space-y-2">
          {wishlist.map((item) => (
            <div key={item.id} className="flex items-start gap-3 p-3 rounded-lg bg-[var(--color-surface)] border border-[var(--color-border)]">
              <div className="w-2 h-2 rounded-full mt-1.5 shrink-0" style={{ backgroundColor: statusColors[item.status] || '#71717a' }} />
              <div className="flex-1 min-w-0">
                <div className="flex items-center gap-2">
                  <span className="text-xs font-mono text-[var(--color-accent)]">{priorityLabels[item.priority]}</span>
                  <span className="text-sm font-medium">{item.title}</span>
                </div>
                {item.description && <div className="text-xs text-[var(--color-text-muted)] mt-0.5">{item.description}</div>}
                <div className="flex items-center gap-2 mt-1">
                  <select
                    className="text-xs px-2 py-0.5 rounded bg-[var(--color-panel)] border border-[var(--color-border)]"
                    value={item.status}
                    onChange={(e) => handleStatusChange(item, e.target.value as WishlistItem['status'])}
                  >
                    <option value="pending">Pending</option>
                    <option value="planning">Planning</option>
                    <option value="in_progress">In Progress</option>
                    <option value="completed">Completed</option>
                    <option value="cancelled">Cancelled</option>
                  </select>
                  {item.category && <span className="text-xs text-[var(--color-text-muted)]">{item.category}</span>}
                </div>
              </div>
              <div className="flex items-center gap-1 shrink-0">
                {item.url && (
                  <a href={item.url} target="_blank" rel="noreferrer" className="text-[var(--color-text-muted)] hover:text-[var(--color-accent)]">
                    <ExternalLink size={14} />
                  </a>
                )}
                <button onClick={() => deleteWishlist(item.id)} className="text-[var(--color-text-muted)] hover:text-red-400">
                  <Trash2 size={14} />
                </button>
              </div>
            </div>
          ))}
        </div>
      )}
    </div>
  );
}
