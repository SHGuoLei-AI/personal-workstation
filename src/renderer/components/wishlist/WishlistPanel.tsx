import { useEffect, useState } from 'react';
import { Plus, Trash2, ExternalLink, Edit3, Check } from 'lucide-react';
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

const statusLabels: Record<string, string> = {
  pending: '待定',
  planning: '计划中',
  in_progress: '进行中',
  completed: '已完成',
  cancelled: '已取消',
};

const emptyForm = { title: '', description: '', url: '', priority: 3, category: '', estimated_cost: 0 };

export function WishlistPanel() {
  const { wishlist, loading, error, fetchWishlist, createWishlist, updateWishlist, deleteWishlist } = usePaStore();
  const [selectedId, setSelectedId] = useState<number | null>(null);
  const [editingId, setEditingId] = useState<number | null>(null);
  const [creating, setCreating] = useState(false);
  const [form, setForm] = useState(emptyForm);

  useEffect(() => { fetchWishlist(); }, []);

  const sorted = [...wishlist].sort((a, b) => a.priority - b.priority);
  const selected = sorted.find((e) => e.id === selectedId) ?? null;

  const handleCreate = async () => {
    if (!form.title) return;
    const item = await createWishlist(form);
    setForm(emptyForm);
    setCreating(false);
    setSelectedId(item.id);
  };

  const handleEdit = (item: WishlistItem) => {
    setEditingId(item.id);
    setForm({
      title: item.title,
      description: item.description || '',
      url: item.url || '',
      priority: item.priority,
      category: item.category || '',
      estimated_cost: item.estimated_cost || 0,
    });
  };

  const handleSaveEdit = async () => {
    if (editingId == null || !form.title) return;
    await updateWishlist(editingId, form);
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
        <div className="flex items-center justify-between px-4 py-3 border-b border-[var(--color-border)] shrink-0">
          <h2 className="text-sm font-semibold">心愿单</h2>
          <button
            onClick={() => { setCreating(true); setEditingId(null); setSelectedId(null); setForm(emptyForm); }}
            className="flex items-center gap-1 px-2 py-1 text-xs rounded bg-[var(--color-accent)] hover:bg-[var(--color-accent-hover)]"
          >
            <Plus size={14} /> 新建
          </button>
        </div>

        <div className="flex-1 overflow-y-auto">
          {loading ? (
            <div className="p-4 text-xs text-[var(--color-text-muted)]">加载中...</div>
          ) : sorted.length === 0 ? (
            <div className="p-4 text-xs text-[var(--color-text-muted)]">暂无愿望</div>
          ) : (
            <div className="divide-y divide-[var(--color-border)]">
              {sorted.map((item) => (
                <button
                  key={item.id}
                  onClick={() => { setSelectedId(item.id); setEditingId(null); setCreating(false); }}
                  className={`w-full text-left p-3 flex items-start gap-2 transition-colors
                    ${selectedId === item.id ? 'bg-[var(--color-surface)]' : 'hover:bg-[var(--color-surface)]'}
                    ${item.status === 'completed' ? 'opacity-50' : ''}`}
                >
                  <div className="w-2 h-2 rounded-full mt-1.5 shrink-0" style={{ backgroundColor: statusColors[item.status] || '#71717a' }} />
                  <div className="flex-1 min-w-0">
                    <div className="flex items-center gap-1.5">
                      <span className="text-[10px] font-mono text-[var(--color-accent)]">{priorityLabels[item.priority]}</span>
                      <span className={`text-xs font-medium ${item.status === 'completed' ? 'line-through' : ''}`}>{item.title}</span>
                    </div>
                    {item.category && <div className="text-[10px] text-[var(--color-text-muted)] mt-0.5">{item.category}</div>}
                  </div>
                </button>
              ))}
            </div>
          )}
        </div>
      </div>

      <div className="flex-1 overflow-y-auto">
        {creating ? (
          <div className="p-4 space-y-3">
            <h3 className="text-sm font-semibold">新建愿望</h3>
            <input className="w-full px-2 py-1.5 text-sm rounded bg-[var(--color-surface)] border border-[var(--color-border)] outline-none focus:border-[var(--color-accent)]"
              placeholder="标题 *" value={form.title}
              onChange={(e) => setForm({ ...form, title: e.target.value })} />
            <div className="flex gap-2">
              <select className="flex-1 px-2 py-1.5 text-sm rounded bg-[var(--color-surface)] border border-[var(--color-border)]"
                value={form.priority} onChange={(e) => setForm({ ...form, priority: Number(e.target.value) })}>
                {[1, 2, 3, 4].map((p) => <option key={p} value={p}>P{p}</option>)}
              </select>
              <input className="flex-1 px-2 py-1.5 text-sm rounded bg-[var(--color-surface)] border border-[var(--color-border)] outline-none focus:border-[var(--color-accent)]"
                placeholder="分类" value={form.category}
                onChange={(e) => setForm({ ...form, category: e.target.value })} />
            </div>
            <input className="w-full px-2 py-1.5 text-sm rounded bg-[var(--color-surface)] border border-[var(--color-border)] outline-none focus:border-[var(--color-accent)]"
              placeholder="链接" value={form.url}
              onChange={(e) => setForm({ ...form, url: e.target.value })} />
            <textarea className="w-full px-2 py-1.5 text-sm rounded bg-[var(--color-surface)] border border-[var(--color-border)] outline-none focus:border-[var(--color-accent)]"
              placeholder="描述" rows={6} value={form.description}
              onChange={(e) => setForm({ ...form, description: e.target.value })} />
            <div className="flex gap-2">
              <button onClick={handleCreate} className="flex items-center gap-1 px-4 py-1.5 text-sm rounded bg-[var(--color-accent)] hover:bg-[var(--color-accent-hover)]">
                <Plus size={14} /> 创建
              </button>
              <button onClick={handleCancel} className="px-4 py-1.5 text-sm rounded border border-[var(--color-border)] hover:bg-[var(--color-panel)]">取消</button>
            </div>
          </div>
        ) : editingId && selected ? (
          <div className="p-4 space-y-3">
            <h3 className="text-sm font-semibold">编辑愿望</h3>
            <input className="w-full px-2 py-1.5 text-sm rounded bg-[var(--color-surface)] border border-[var(--color-border)] outline-none focus:border-[var(--color-accent)]"
              placeholder="标题 *" value={form.title}
              onChange={(e) => setForm({ ...form, title: e.target.value })} />
            <div className="flex gap-2">
              <select className="flex-1 px-2 py-1.5 text-sm rounded bg-[var(--color-surface)] border border-[var(--color-border)]"
                value={form.priority} onChange={(e) => setForm({ ...form, priority: Number(e.target.value) })}>
                {[1, 2, 3, 4].map((p) => <option key={p} value={p}>P{p}</option>)}
              </select>
              <input className="flex-1 px-2 py-1.5 text-sm rounded bg-[var(--color-surface)] border border-[var(--color-border)] outline-none focus:border-[var(--color-accent)]"
                placeholder="分类" value={form.category}
                onChange={(e) => setForm({ ...form, category: e.target.value })} />
            </div>
            <input className="w-full px-2 py-1.5 text-sm rounded bg-[var(--color-surface)] border border-[var(--color-border)] outline-none focus:border-[var(--color-accent)]"
              placeholder="链接" value={form.url}
              onChange={(e) => setForm({ ...form, url: e.target.value })} />
            <textarea className="w-full px-2 py-1.5 text-sm rounded bg-[var(--color-surface)] border border-[var(--color-border)] outline-none focus:border-[var(--color-accent)]"
              placeholder="描述" rows={6} value={form.description}
              onChange={(e) => setForm({ ...form, description: e.target.value })} />
            <div className="flex gap-2">
              <button onClick={handleSaveEdit} className="flex items-center gap-1 px-4 py-1.5 text-sm rounded bg-[var(--color-accent)] hover:bg-[var(--color-accent-hover)]">
                <Check size={14} /> 保存
              </button>
              <button onClick={handleCancel} className="px-4 py-1.5 text-sm rounded border border-[var(--color-border)] hover:bg-[var(--color-panel)]">取消</button>
              <button onClick={() => { deleteWishlist(selected.id); setSelectedId(null); setEditingId(null); }}
                className="ml-auto flex items-center gap-1 px-3 py-1.5 text-sm rounded text-red-400 hover:bg-red-400/10">
                <Trash2 size={14} /> 删除
              </button>
            </div>
          </div>
        ) : selected ? (
          <div className="p-4">
            <div className="flex items-center justify-between mb-4">
              <div className="flex items-center gap-2">
                <span className="text-xs font-mono text-[var(--color-accent)]">{priorityLabels[selected.priority]}</span>
                <h2 className="text-lg font-semibold">{selected.title}</h2>
              </div>
              <button onClick={() => handleEdit(selected)} className="p-1.5 rounded hover:bg-[var(--color-surface)] text-[var(--color-text-muted)] hover:text-[var(--color-text-primary)]">
                <Edit3 size={16} />
              </button>
            </div>

            <div className="space-y-4 text-sm">
              <div className="flex items-center gap-3">
                <span className="text-xs text-[var(--color-text-muted)]">状态</span>
                <select
                  className="text-xs px-2 py-1 rounded bg-[var(--color-surface)] border border-[var(--color-border)]"
                  value={selected.status}
                  onChange={(e) => updateWishlist(selected.id, { status: e.target.value as WishlistItem['status'] })}
                >
                  <option value="pending">待定</option>
                  <option value="planning">计划中</option>
                  <option value="in_progress">进行中</option>
                  <option value="completed">已完成</option>
                  <option value="cancelled">已取消</option>
                </select>
                <div className="w-2 h-2 rounded-full" style={{ backgroundColor: statusColors[selected.status] || '#71717a' }} />
              </div>

              {selected.category && (
                <div>
                  <span className="text-xs text-[var(--color-text-muted)] block">分类</span>
                  <span>{selected.category}</span>
                </div>
              )}

              {selected.url && (
                <div>
                  <span className="text-xs text-[var(--color-text-muted)] block">链接</span>
                  <a href={selected.url} target="_blank" rel="noreferrer" className="text-[var(--color-accent)] hover:underline flex items-center gap-1">
                    {selected.url} <ExternalLink size={12} />
                  </a>
                </div>
              )}

              {selected.estimated_cost > 0 && (
                <div>
                  <span className="text-xs text-[var(--color-text-muted)] block">预估费用</span>
                  <span>¥{selected.estimated_cost.toLocaleString()}</span>
                </div>
              )}

              {selected.description && (
                <div>
                  <span className="text-xs text-[var(--color-text-muted)] block mb-1">描述</span>
                  <p className="whitespace-pre-wrap text-[var(--color-text-secondary)] bg-[var(--color-surface)] rounded p-3 border border-[var(--color-border)]">
                    {selected.description}
                  </p>
                </div>
              )}
            </div>
          </div>
        ) : (
          <div className="flex items-center justify-center h-full text-xs text-[var(--color-text-muted)]">
            选择愿望查看详情
          </div>
        )}
      </div>
    </div>
  );
}
