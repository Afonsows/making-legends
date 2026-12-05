import { create } from 'zustand';
import { supabase } from '../services/supabase';
import { Metrics, parseMetrics } from '../core/metrics';

interface AdminState {
  /** A conta logada pode ver o painel (public.am_i_admin) */
  isAdmin: boolean;
  userId: string | null;
  metrics: Metrics | null;
  loading: boolean;
  error: string | null;
  setUser: (id: string | null) => void;
  load: () => Promise<void>;
}

/** Painel do dono: não fica guardado no aparelho, sempre busca na hora. */
export const useAdminStore = create<AdminState>()((set, get) => ({
  isAdmin: false,
  userId: null,
  metrics: null,
  loading: false,
  error: null,

  setUser: (id) => {
    if (get().userId === id) return;
    set({ userId: id, isAdmin: false, metrics: null, error: null });
    if (!id) return;
    supabase
      .rpc('am_i_admin')
      .then(({ data, error }) => {
        if (!error && get().userId === id) set({ isAdmin: data === true });
      })
      .then(undefined, () => undefined);
  },

  load: async () => {
    if (!get().isAdmin || get().loading) return;
    set({ loading: true, error: null });
    try {
      const { data, error } = await supabase.rpc('admin_metrics');
      const m = error ? null : parseMetrics(data);
      set({ metrics: m ?? get().metrics, error: m ? null : 'Não consegui carregar os números. Confira a internet e tente de novo.' });
    } catch {
      set({ error: 'Sem conexão. Confira a internet e tente de novo.' });
    } finally {
      set({ loading: false });
    }
  },
}));

// Só no ambiente de desenvolvimento: permite ver o painel com números de exemplo
if (import.meta.env.DEV) (window as unknown as { __admin?: typeof useAdminStore }).__admin = useAdminStore;
