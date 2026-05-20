import { useEffect, useState, useRef } from 'react';
import { Search, X, Edit3, Check, Trash2, Plus } from 'lucide-react';
import { usePaStore } from '../../stores/pa-store';
import type { BankCard } from '../../../shared/types';

const CARD_FIELDS: { key: keyof BankCard; label: string }[] = [
  { key: 'bank', label: '银行' },
  { key: 'card_name', label: '卡名' },
  { key: 'card_category', label: '卡种' },
  { key: 'status', label: '状态' },
  { key: 'card_number', label: '卡号' },
  { key: 'currency', label: '币种' },
  { key: 'credit_limit', label: '额度' },
  { key: 'repayment', label: '还款' },
  { key: 'level', label: '等级' },
  { key: 'organization', label: '组织' },
  { key: 'physical_card', label: '实体卡' },
  { key: 'chip_type', label: '芯片类型' },
  { key: 'location', label: '发卡地' },
  { key: 'branch', label: '开户行' },
  { key: 'apply_date', label: '申办时间' },
  { key: 'valid_period', label: '有效期' },
  { key: 'fee', label: '年费' },
  { key: 'related_account', label: '关联账户' },
  { key: 'notes', label: '备注' },
];

const locationLabels: Record<string, string> = {
  domestic: '国内',
  overseas: '海外',
};

const categoryLabels: Record<string, string> = {
  debit: '借记卡',
  credit: '信用卡',
};

export function CardPanel() {
  const { cards, loading, error, fetchCards, selectedCard, fetchCard, updateCard, deleteCard, createCard } = usePaStore();
  const [search, setSearch] = useState('');
  const [categoryFilter, setCategoryFilter] = useState('');
  const [locationFilter, setLocationFilter] = useState('');
  const [detailId, setDetailId] = useState<number | null>(null);
  const [editing, setEditing] = useState(false);
  const [editForm, setEditForm] = useState<Record<string, string>>({});
  const [creating, setCreating] = useState(false);

  const [sortMode, setSortMode] = useState<'db' | 'bank'>('db');

  useEffect(() => { fetchCards(undefined, undefined, sortMode === 'bank' ? 'bank' : undefined); }, []);

  const handleFilter = () => {
    fetchCards(categoryFilter || undefined, locationFilter || undefined, sortMode === 'bank' ? 'bank' : undefined);
  };

  const filtered = cards
    .filter((c) => {
      if (!search) return true;
      const q = search.toLowerCase();
      return (
        c.bank.toLowerCase().includes(q) ||
        c.card_name.toLowerCase().includes(q) ||
        (c.card_number && c.card_number.includes(q)) ||
        (c.notes && c.notes.toLowerCase().includes(q))
      );
    })
    .sort((a, b) => {
      if (sortMode === 'bank') {
        const bankCmp = a.bank.localeCompare(b.bank);
        if (bankCmp !== 0) return bankCmp;
        return a.card_name.localeCompare(b.card_name);
      }
      const aOrd = a.display_order || 0;
      const bOrd = b.display_order || 0;
      if (aOrd === 0 && bOrd === 0) return 0;
      if (aOrd === 0) return 1;
      if (bOrd === 0) return -1;
      return aOrd - bOrd;
    });

  const handleCardClick = async (card: BankCard) => {
    setDetailId(card.id);
    setEditing(false);
    await fetchCard(card.id);
  };

  const handleStartEdit = () => {
    if (!selectedCard) return;
    const form: Record<string, string> = {};
    for (const { key } of CARD_FIELDS) {
      form[key] = String(selectedCard[key] ?? '');
    }
    setEditForm(form);
    setEditing(true);
    setCreating(false);
  };

  const handleStartCreate = () => {
    const form: Record<string, string> = {};
    for (const { key } of CARD_FIELDS) {
      form[key] = '';
    }
    setEditForm(form);
    setCreating(true);
    setEditing(true);
    setDetailId(null);
  };

  const handleAdd = async () => {
    const card = await createCard(editForm);
    await fetchCards(categoryFilter || undefined, locationFilter || undefined, sortMode === 'bank' ? 'bank' : undefined);
    setDetailId(card.id);
    await fetchCard(card.id);
    setEditing(false);
    setCreating(false);
  };

  const handleSaveEdit = async () => {
    if (!selectedCard) return;
    await updateCard(selectedCard.id, editForm);
    await fetchCards(categoryFilter || undefined, locationFilter || undefined, sortMode === 'bank' ? 'bank' : undefined);
    setDetailId(selectedCard.id);
    await fetchCard(selectedCard.id);
    setEditing(false);
    setCreating(false);
  };

  const handleDelete = async () => {
    if (!selectedCard) return;
    await deleteCard(selectedCard.id);
    setDetailId(null);
    setEditing(false);
  };

  const initialLoad = useRef(true);

  useEffect(() => {
    if (filtered.length === 0) {
      setDetailId(null);
      return;
    }
    if (!detailId || !filtered.some((c) => c.id === detailId)) {
      if (initialLoad.current || detailId !== filtered[0].id) {
        initialLoad.current = false;
        handleCardClick(filtered[0]);
      }
    }
  }, [filtered, detailId]);

  if (error) return <div className="p-4 text-red-400">错误: {error}</div>;

  return (
    <div className="p-4 h-full flex flex-col overflow-hidden">
      <div className="flex items-center gap-2 mb-4 shrink-0">
        <button
          onClick={() => setSortMode(sortMode === 'db' ? 'bank' : 'db')}
          className={`w-[110px] px-3 py-1.5 text-sm rounded border transition-colors shrink-0
            ${sortMode === 'bank'
              ? 'bg-[var(--color-accent)] border-[var(--color-accent)]'
              : 'border-[var(--color-border)] hover:bg-[var(--color-surface)] text-[var(--color-text-muted)]'
            }`}
        >
          {sortMode === 'bank' ? '按银行排序' : '默认排序'}
        </button>
        <div className="flex-1 flex items-center gap-2 px-3 py-1.5 rounded-lg bg-[var(--color-surface)] border border-[var(--color-border)]">
          <Search size={14} className="text-[var(--color-text-muted)]" />
          <input
            className="flex-1 bg-transparent text-sm outline-none"
            placeholder="搜索银行卡..."
            value={search}
            onChange={(e) => setSearch(e.target.value)}
          />
          {search && (
            <button onClick={() => setSearch('')}><X size={14} /></button>
          )}
        </div>
        <select
          className="px-2 py-1.5 text-sm rounded bg-[var(--color-surface)] border border-[var(--color-border)]"
          value={categoryFilter}
          onChange={(e) => { setCategoryFilter(e.target.value); }}
        >
          <option value="">全部类型</option>
          <option value="debit">借记卡</option>
          <option value="credit">信用卡</option>
        </select>
        <select
          className="px-2 py-1.5 text-sm rounded bg-[var(--color-surface)] border border-[var(--color-border)]"
          value={locationFilter}
          onChange={(e) => { setLocationFilter(e.target.value); }}
        >
          <option value="">全部地区</option>
          <option value="domestic">国内</option>
          <option value="overseas">海外</option>
        </select>
        <button onClick={handleFilter} className="px-3 py-1.5 text-sm rounded bg-[var(--color-accent)] hover:bg-[var(--color-accent-hover)]">
          筛选
        </button>
      </div>

      {loading ? (
        <div className="text-sm text-[var(--color-text-muted)]">加载中...</div>
      ) : (
        <div className="flex gap-4 flex-1 min-h-0 overflow-hidden">
          <div className={`space-y-1 overflow-y-auto ${detailId ? 'w-80' : 'w-full'}`}>
            {filtered.length === 0 ? (
              <div className="text-sm text-[var(--color-text-muted)]">无匹配银行卡</div>
            ) : (
              filtered.map((c) => (
                <button
                  key={c.id}
                  onClick={() => handleCardClick(c)}
                  className={`w-full text-left p-3 rounded-lg border transition-colors
                    ${detailId === c.id
                      ? 'bg-[var(--color-surface)] border-[var(--color-accent)]'
                      : 'bg-[var(--color-surface)] border-[var(--color-border)] hover:border-[var(--color-text-muted)]'
                    }`}
                >
                  <div className="flex items-center justify-between">
                    <span className="text-sm font-medium">{c.bank}</span>
                    <span className="text-xs text-[var(--color-text-muted)]">{categoryLabels[c.card_category] || c.card_category}</span>
                  </div>
                  <div className="text-xs text-[var(--color-text-muted)] mt-0.5">
                    {c.card_name} {c.currency && `· ${c.currency}`} {c.location && `· ${locationLabels[c.location] || c.location}`}
                  </div>
                  {c.card_number && (
                    <div className="text-xs font-mono text-[var(--color-text-secondary)] mt-0.5">{c.card_number}</div>
                  )}
                </button>
              ))
            )}
            <button
              onClick={handleStartCreate}
              className="w-full text-left p-3 rounded-lg border border-dashed border-[var(--color-text-muted)] text-[var(--color-text-muted)] hover:border-[var(--color-accent)] hover:text-[var(--color-accent)] transition-colors flex items-center gap-2"
            >
              <Plus size={16} /> 新增银行卡
            </button>
          </div>

          {creating && (
            <div className="flex-1 p-4 rounded-lg bg-[var(--color-surface)] border border-[var(--color-border)] overflow-y-auto">
              <h3 className="font-semibold mb-3">新增银行卡</h3>
              <div className="grid grid-cols-2 gap-x-3 gap-y-2 max-h-[calc(100vh-200px)] overflow-auto">
                {CARD_FIELDS.map(({ key, label }) => (
                  <div key={key} className="flex flex-col gap-0.5">
                    <label className="text-[10px] text-[var(--color-text-muted)]">{label}</label>
                    <input
                      className="px-2 py-1 text-xs rounded bg-[var(--color-panel)] border border-[var(--color-border)] outline-none focus:border-[var(--color-accent)]"
                      value={editForm[key] ?? ''}
                      onChange={(e) => setEditForm({ ...editForm, [key]: e.target.value })}
                    />
                  </div>
                ))}
              </div>
              <div className="flex items-center gap-2 mt-4">
                <button onClick={handleAdd} className="flex items-center gap-1 px-3 py-1.5 text-xs rounded bg-[var(--color-accent)] hover:bg-[var(--color-accent-hover)]"><Plus size={14} /> 添加</button>
                <button onClick={() => {
                  setEditing(false);
                  setCreating(false);
                  if (cards.length > 0) handleCardClick(cards[0]);
                  else setDetailId(null);
                }} className="px-3 py-1.5 text-xs rounded border border-[var(--color-border)] hover:bg-[var(--color-panel)]">取消</button>
              </div>
            </div>
          )}

          {!creating && detailId && selectedCard && (
            editing ? (
              <div className="flex-1 p-4 rounded-lg bg-[var(--color-surface)] border border-[var(--color-border)] overflow-y-auto">
                <h3 className="font-semibold mb-3">编辑银行卡</h3>
                <div className="grid grid-cols-2 gap-x-3 gap-y-2 max-h-[calc(100vh-200px)] overflow-auto">
                  {CARD_FIELDS.map(({ key, label }) => (
                    <div key={key} className="flex flex-col gap-0.5">
                      <label className="text-[10px] text-[var(--color-text-muted)]">{label}</label>
                      <input
                        className="px-2 py-1 text-xs rounded bg-[var(--color-panel)] border border-[var(--color-border)] outline-none focus:border-[var(--color-accent)]"
                        value={editForm[key] ?? ''}
                        onChange={(e) => setEditForm({ ...editForm, [key]: e.target.value })}
                      />
                    </div>
                  ))}
                </div>
                <div className="flex items-center gap-2 mt-4">
                  <button onClick={handleSaveEdit} className="flex items-center gap-1 px-3 py-1.5 text-xs rounded bg-[var(--color-accent)] hover:bg-[var(--color-accent-hover)]"><Check size={14} /> 保存</button>
                  <button onClick={() => setEditing(false)} className="px-3 py-1.5 text-xs rounded border border-[var(--color-border)] hover:bg-[var(--color-panel)]">取消</button>
                  <button onClick={handleDelete} className="ml-auto flex items-center gap-1 px-3 py-1.5 text-xs rounded text-red-400 hover:bg-red-400/10"><Trash2 size={14} /> 删除</button>
                </div>
              </div>
            ) : (
              <div className="flex-1 p-4 rounded-lg bg-[var(--color-surface)] border border-[var(--color-border)] overflow-y-auto">
                <div className="flex items-center justify-between mb-3">
                  <h3 className="font-semibold">{selectedCard.bank} - {selectedCard.card_name}</h3>
                  <button onClick={handleStartEdit} className="p-1 rounded hover:bg-[var(--color-panel)] text-[var(--color-text-muted)] hover:text-[var(--color-text-primary)]"><Edit3 size={16} /></button>
                </div>
                <dl className="grid grid-cols-2 gap-x-4 gap-y-2 text-sm">
                  {Object.entries(selectedCard).filter(([k]) => !['id', 'created_at', 'updated_at', 'display_order'].includes(k)).map(([key, value]) => (
                    value ? (
                      <div key={key} className="flex flex-col">
                        <dt className="text-xs text-[var(--color-text-muted)]">
                          {CARD_FIELDS.find((f) => f.key === key)?.label || key}
                        </dt>
                        <dd className="text-sm">{String(value)}</dd>
                      </div>
                    ) : null
                  ))}
                </dl>
              </div>
            )
          )}
        </div>
      )}
    </div>
  );
}
