import { create } from 'zustand';
import { getWallet, createCheckout } from '../lib/api/wallet';

export const useWallet = create((set, get) => ({
  balance: 0,
  transactions: [],
  loading: false,
  error: null,

  loadBalance: async () => {
    set({ loading: true, error: null });
    try {
      const data = await getWallet();
      set({ balance: data.balance ?? 0, transactions: data.transactions ?? [], loading: false });
    } catch (err) {
      set({ loading: false, error: err?.response?.data?.detail ?? 'Yüklenemedi' });
    }
  },

  checkout: async (packageId, creatorCode) => {
    try {
      const data = await createCheckout(packageId, creatorCode);
      if (data.checkout_url) {
        window.electronAPI?.shell?.openExternal?.(data.checkout_url);
      }
      return data;
    } catch (err) {
      throw err;
    }
  },

  onWalletUpdated: (payload) => {
    if (typeof payload?.balance === 'number') {
      set({ balance: payload.balance });
    }
  },
}));
