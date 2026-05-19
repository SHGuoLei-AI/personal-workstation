import { useEffect, useState, useRef } from 'react';
import { Search, X, Edit3, Check, Trash2, Plus } from 'lucide-react';
import { usePaStore } from '../../stores/pa-store';
import type { BankCard } from '../../../shared/types';

const CARD_FIELDS: { key: keyof BankCard; label: string }[] = [
  { key: 'bank', label: 'Bank' },
  { key: 'card_name', label: 'Card Name' },
  { key: 'card_category', label: 'Category' },
  { key: 'status', label: 'Status' },
  { key: 'card_number', label: 'Card Number' },
  { key: 'currency', label: 'Currency' },
  { key: 'credit_limit', label: 'Credit Limit' },
  { key: 'repayment', label: 'Repayment' },
  { key: 'level', label: 'Level' },
  { key: 'organization', label: 'Organization' },
  { key: 'physical_card', label: 'Physical Card' },
  { key: 'chip_type', label: 'Chip Type' },
  { key: 'location', label: 'Location' },
  { key: 'branch', label: 'Branch' },
  { key: 'apply_date', label: 'Apply Date' },
  { key: 'valid_period', label: 'Valid Period' },
  { key: 'fee', label: 'Fee' },
  { key: 'related_account', label: 'Related Account' },
  { key: 'notes', label: 'Notes' },
];

export function CardPanel() {
  const { cards, loading, error, fetchCards, selectedCard, fetchCard, updateCard, deleteCard, createCard } = usePaStore();
  const [search, setSearch] = useState('');
  const [categoryFilter, setCategoryFilter] = useState('');
  const [locationFilter, setLocationFilter] = useState('');
  const [detailId, setDetailId] = useState<number | null>(null);
  const [editing, setEditing] = useState(false);
  const [editForm, setEditForm] = useState<Record<string, string>>({});
  const [creating, setCreating] = useState(false);

  useEffect(() => { fetchCards(); }, []);

  const handleFilter = () => {
    fetchCards(categoryFilter || undefined, locationFilter || undefined);
  };

  const filtered = cards.filter((c) => {
    if (!search) return true;
    const q = search.toLowerCase();
    return (
      c.bank.toLowerCase().includes(q) ||
      c.card_name.toLowerCase().includes(q) ||
      (c.card_number && c.card_number.includes(q)) ||
      (c.notes && c.notes.toLowerCase().includes(q))
    );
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
    await fetchCards(categoryFilter || undefined, locationFilter || undefined);
    setDetailId(card.id);
    await fetchCard(card.id);
    setEditing(false);
    setCreating(false);
  };

  const handleSaveEdit = async () => {
    if (!selectedCard) return;
    await updateCard(selectedCard.id, editForm);
    await fetchCards(categoryFilter || undefined, locationFilter || undefined);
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

  // Auto-select first card on load, and keep detail in sync when filtered results change
  useEffect(() => {
    if (filtered.length === 0) {
      setDetailId(null);
      return;
    }
    if (!detailId || !filtered.some((c) => c.id === detailId)) {
      // Only call fetchCard if we don't already have the detail loaded
      if (initialLoad.current || detailId !== filtered[0].id) {
        initialLoad.current = false;
        handleCardClick(filtered[0]);
      }
    }
  }, [filtered, detailId]);

  if (error) return <div className="p-4 text-red-400">Error: {error}</div>;

  return (
    <div className="p-4">
      <div className="flex items-center gap-2 mb-4">
        <div className="flex-1 flex items-center gap-2 px-3 py-1.5 rounded-lg bg-[var(--color-surface)] border border-[var(--color-border)]">
          <Search size={14} className="text-[var(--color-text-muted)]" />
          <input
            className="flex-1 bg-transparent text-sm outline-none"
            placeholder="Search cards..."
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
          <option value="">All types</option>
          <option value="debit">Debit</option>
          <option value="credit">Credit</option>
        </select>
        <select
          className="px-2 py-1.5 text-sm rounded bg-[var(--color-surface)] border border-[var(--color-border)]"
          value={locationFilter}
          onChange={(e) => { setLocationFilter(e.target.value); }}
        >
          <option value="">All locations</option>
          <option value="domestic">Domestic</option>
          <option value="overseas">Overseas</option>
        </select>
        <button onClick={handleFilter} className="px-3 py-1.5 text-sm rounded bg-[var(--color-accent)] hover:bg-[var(--color-accent-hover)]">
          Filter
        </button>
      </div>

      {loading ? (
        <div className="text-sm text-[var(--color-text-muted)]">Loading...</div>
      ) : (
        <div className="flex gap-4">
          <div className={`space-y-1 ${detailId ? 'w-1/2' : 'w-full'}`}>
            {filtered.length === 0 ? (
              <div className="text-sm text-[var(--color-text-muted)]">No cards found.</div>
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
                    <span className="text-xs text-[var(--color-text-muted)]">{c.card_category}</span>
                  </div>
                  <div className="text-xs text-[var(--color-text-muted)] mt-0.5">
                    {c.card_name} {c.currency && `· ${c.currency}`} {c.location && `· ${c.location}`}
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
              <Plus size={16} /> Add New Card
            </button>
          </div>

          {/* Creating: show add form */}
          {creating && (
            <div className="w-1/2 p-4 rounded-lg bg-[var(--color-surface)] border border-[var(--color-border)] h-fit sticky top-0">
              <h3 className="font-semibold mb-3">New Card</h3>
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
                <button onClick={handleAdd} className="flex items-center gap-1 px-3 py-1.5 text-xs rounded bg-[var(--color-accent)] hover:bg-[var(--color-accent-hover)]"><Plus size={14} /> Add</button>
                <button onClick={() => {
                  setEditing(false);
                  setCreating(false);
                  if (cards.length > 0) handleCardClick(cards[0]);
                  else setDetailId(null);
                }} className="px-3 py-1.5 text-xs rounded border border-[var(--color-border)] hover:bg-[var(--color-panel)]">Cancel</button>
              </div>
            </div>
          )}

          {/* Existing card: detail or edit */}
          {!creating && detailId && selectedCard && (
            editing ? (
              <div className="w-1/2 p-4 rounded-lg bg-[var(--color-surface)] border border-[var(--color-border)] h-fit sticky top-0">
                <h3 className="font-semibold mb-3">Edit Card</h3>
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
                  <button onClick={handleSaveEdit} className="flex items-center gap-1 px-3 py-1.5 text-xs rounded bg-[var(--color-accent)] hover:bg-[var(--color-accent-hover)]"><Check size={14} /> Save</button>
                  <button onClick={() => setEditing(false)} className="px-3 py-1.5 text-xs rounded border border-[var(--color-border)] hover:bg-[var(--color-panel)]">Cancel</button>
                  <button onClick={handleDelete} className="ml-auto flex items-center gap-1 px-3 py-1.5 text-xs rounded text-red-400 hover:bg-red-400/10"><Trash2 size={14} /> Delete</button>
                </div>
              </div>
            ) : (
              <div className="w-1/2 p-4 rounded-lg bg-[var(--color-surface)] border border-[var(--color-border)] h-fit sticky top-0">
                <div className="flex items-center justify-between mb-3">
                  <h3 className="font-semibold">{selectedCard.bank} - {selectedCard.card_name}</h3>
                  <button onClick={handleStartEdit} className="p-1 rounded hover:bg-[var(--color-panel)] text-[var(--color-text-muted)] hover:text-[var(--color-text-primary)]"><Edit3 size={16} /></button>
                </div>
                <dl className="grid grid-cols-2 gap-x-4 gap-y-2 text-sm">
                  {Object.entries(selectedCard).filter(([k]) => !['id', 'created_at', 'updated_at'].includes(k)).map(([key, value]) => (
                    value ? (
                      <div key={key} className="flex flex-col">
                        <dt className="text-xs text-[var(--color-text-muted)] capitalize">{key.replace(/_/g, ' ')}</dt>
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
