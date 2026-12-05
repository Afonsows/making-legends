import React, { useState } from 'react';
import { AlertTriangle, Download } from 'lucide-react';
import { supabase } from '../../services/supabase';
import { syncService } from '../../services/syncService';
import { deleteMyAccount } from '../../services/authFlows';
import { downloadBackupFile } from '../../utils/backup';
import { wipeLocalAppData } from '../../utils/localData';

const CONFIRM_WORD = 'EXCLUIR';

/**
 * Excluir conta (LGPD): pede para digitar EXCLUIR, oferece baixar uma
 * cópia antes, apaga na nuvem, sai da conta e limpa este aparelho.
 */
export const DeleteAccountPanel: React.FC<{ userId: string; onCancel: () => void }> = ({ userId, onCancel }) => {
  const [typed, setTyped] = useState('');
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [done, setDone] = useState<string | null>(null);

  const run = async () => {
    if (typed.trim().toUpperCase() !== CONFIRM_WORD || !userId) return;
    setBusy(true);
    setError(null);
    try {
      // Para a sincronização antes: nada deste aparelho pode recriar os dados
      syncService.setUser(null);
      const result = await deleteMyAccount(userId);
      await supabase.auth.signOut().catch(() => undefined);
      wipeLocalAppData();
      setDone(result.message);
      setTimeout(() => window.location.reload(), 3500);
    } catch (err) {
      syncService.setUser(userId);
      setError((err as Error).message || 'Não deu para excluir agora. Tente de novo.');
      setBusy(false);
    }
  };

  if (done) {
    return <div className="p-3 rounded-xl border border-emerald-500/60 bg-emerald-950/40 text-emerald-300 text-xs">{done}</div>;
  }

  return (
    <div className="p-3.5 rounded-xl border border-rose-500/50 bg-rose-950/30 space-y-3 text-xs">
      <div className="flex gap-2 text-rose-300 font-semibold">
        <AlertTriangle className="w-4 h-4 shrink-0" />
        <span>Isso apaga para sempre o seu perfil, missões, desafios, XP, Ouro e histórico, na nuvem e neste aparelho.</span>
      </div>
      <p className="text-slate-400">Outros aparelhos conectados também perdem o acesso. Se quiser guardar uma cópia, baixe antes.</p>
      <button type="button" onClick={downloadBackupFile} className="flex items-center gap-1.5 text-shinobi-gold hover:underline">
        <Download className="w-3.5 h-3.5" /> Baixar uma cópia dos meus dados
      </button>
      <label className="block space-y-1">
        <span className="text-slate-300">
          Para confirmar, digite <b>{CONFIRM_WORD}</b>
        </span>
        <input
          value={typed}
          onChange={(e) => setTyped(e.target.value)}
          autoCapitalize="characters"
          className="w-full bg-shinobi-bg border border-shinobi-border rounded-lg px-3 py-2 text-xs text-slate-100 focus:outline-none focus:border-rose-400"
        />
      </label>
      {error && <p className="text-rose-300">{error}</p>}
      <div className="flex gap-2">
        <button type="button" onClick={onCancel} disabled={busy} className="flex-1 py-2 rounded-lg border border-shinobi-border text-slate-300">
          Cancelar
        </button>
        <button
          type="button"
          onClick={run}
          disabled={busy || typed.trim().toUpperCase() !== CONFIRM_WORD}
          className="flex-1 py-2 rounded-lg bg-rose-600 text-white font-bold disabled:opacity-40"
        >
          {busy ? 'Excluindo...' : 'Excluir de vez'}
        </button>
      </div>
    </div>
  );
};
