import { create } from 'zustand';
import type { WishlistItem, BankCard } from '../../shared/types';

interface PaState {
  wishlist: WishlistItem[];
  cards: BankCard[];
  selectedCard: BankCard | null;
  loading: boolean;
  error: string | null;

  fetchWishlist: (status?: string) => Promise<void>;
  createWishlist: (data: Partial<WishlistItem>) => Promise<WishlistItem>;
  updateWishlist: (id: number, data: Partial<WishlistItem>) => Promise<void>;
  deleteWishlist: (id: number) => Promise<void>;

  fetchCards: (category?: string, location?: string, sort?: string) => Promise<void>;
  fetchCard: (id: number) => Promise<void>;
  createCard: (data: Partial<BankCard>) => Promise<BankCard>;
  updateCard: (id: number, data: Partial<BankCard>) => Promise<void>;
  deleteCard: (id: number) => Promise<void>;
}

export const usePaStore = create<PaState>((set) => ({
  wishlist: [],
  cards: [],
  selectedCard: null,
  loading: false,
  error: null,

  fetchWishlist: async (status) => {
    set({ loading: true, error: null });
    try {
      const result = await window.electronAPI.getWishlist(status);
      set({ wishlist: result.items, loading: false });
    } catch (e) {
      set({ error: String(e), loading: false });
    }
  },
  createWishlist: async (data) => {
    const item = await window.electronAPI.createWishlist(data);
    set((s) => ({ wishlist: [...s.wishlist, item] }));
    return item;
  },
  updateWishlist: async (id, data) => {
    const item = await window.electronAPI.updateWishlist(id, data);
    set((s) => ({ wishlist: s.wishlist.map((e) => (e.id === id ? { ...e, ...item } : e)) }));
  },
  deleteWishlist: async (id) => {
    await window.electronAPI.deleteWishlist(id);
    set((s) => ({ wishlist: s.wishlist.filter((e) => e.id !== id) }));
  },

  fetchCards: async (category, location, sort) => {
    set({ loading: true, error: null });
    try {
      const result = await window.electronAPI.getCards(category, location, sort);
      set({ cards: result.items, loading: false });
    } catch (e) {
      set({ error: String(e), loading: false });
    }
  },
  fetchCard: async (id) => {
    try {
      const card = await window.electronAPI.getCard(id);
      set({ selectedCard: card });
    } catch (e) {
      set({ error: String(e) });
    }
  },
  createCard: async (data) => {
    const item = await window.electronAPI.createCard(data);
    set((s) => ({ cards: [...s.cards, item] }));
    return item;
  },
  updateCard: async (id, data) => {
    const item = await window.electronAPI.updateCard(id, data);
    set((s) => ({ cards: s.cards.map((e) => (e.id === id ? { ...e, ...item } : e)) }));
  },
  deleteCard: async (id) => {
    await window.electronAPI.deleteCard(id);
    set((s) => ({ cards: s.cards.filter((e) => e.id !== id) }));
  },
}));
