import { create } from 'zustand';
import type { ServiceState } from '../../shared/types';

export type AppTab = 'search' | 'mail' | 'calendar' | 'schedule' | 'wishlist' | 'cards';

interface AppState {
  activeTab: AppTab;
  isAgentOpen: boolean;
  serviceStatus: ServiceState;
  setActiveTab: (tab: AppTab) => void;
  toggleAgent: () => void;
  refreshServiceStatus: () => Promise<void>;
}

export const useAppStore = create<AppState>((set) => ({
  activeTab: 'schedule',
  isAgentOpen: false,
  serviceStatus: { email: 'stopped', wendy: 'stopped', pa: 'stopped', calendar: 'stopped' },

  setActiveTab: (tab) => set({ activeTab: tab }),

  toggleAgent: () => set((s) => ({ isAgentOpen: !s.isAgentOpen })),

  refreshServiceStatus: async () => {
    try {
      const status = await window.electronAPI.checkServiceHealth();
      set({ serviceStatus: status });
    } catch {
      // keep current status on error
    }
  },
}));
