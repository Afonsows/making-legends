import React, { useState } from 'react';
import { KeyRound, CheckCircle2, AlertCircle } from 'lucide-react';
import { updatePassword } from '../../services/authFlows';
import { SystemFrame } from '../ui/SystemFrame';

/** Aberto pelo link "esqueci a senha": a pessoa já entrou e define a senha nova. */
export const NewPasswordModal: React.FC<{ onClose: () => void }> = ({ onClose }) => {
  const [password, setPassword] = useState('');
  const [repeat, setRepeat] = useState('');
  const [busy, setBusy] = useState(false);
  const [message, setMessage] = useState<{ ok: boolean; text: string } | null>(null);

  const submit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (password !== repeat) {
      setMessage({ ok: false, text: 'As duas senhas não são iguais.' });
      return;
    }
    setBusy(true);
    const res = await updatePassword(password);
    setMessage({ ok: res.ok, text: res.message });
    setBusy(false);
    if (res.ok) setTimeout(onClose, 1600);
  };

  return (
    <div className="modal-overlay z-[120] bg-black/85">
      <form onSubmit={submit} className="sys-window sys-blue w-full max-w-sm p-6 space-y-4 my-auto">
        <div className="sys-bg" aria-hidden="true" />
        <SystemFrame />
        <div className="flex items-center gap-2 text-ink font-bold">
          <KeyRound className="w-5 h-5 text-accent" /> Criar senha nova
        </div>
        <p className="text-xs text-ink2">Você entrou pelo link do e-mail. Defina a senha que vai usar daqui em diante.</p>
        <input
          type="password"
          autoComplete="new-password"
          minLength={6}
          required
          placeholder="Senha nova (mínimo 6)"
          value={password}
          onChange={(e) => setPassword(e.target.value)}
          className="w-full bg-shinobi-bg border border-line rounded-xl px-3 py-2.5 text-sm text-ink focus:outline-none focus:border-accent"
        />
        <input
          type="password"
          autoComplete="new-password"
          minLength={6}
          required
          placeholder="Repita a senha"
          value={repeat}
          onChange={(e) => setRepeat(e.target.value)}
          className="w-full bg-shinobi-bg border border-line rounded-xl px-3 py-2.5 text-sm text-ink focus:outline-none focus:border-accent"
        />
        {message && (
          <div className={`text-xs flex items-center gap-2 ${message.ok ? 'text-ok' : 'text-danger'}`}>
            {message.ok ? <CheckCircle2 className="w-4 h-4" /> : <AlertCircle className="w-4 h-4" />}
            {message.text}
          </div>
        )}
        <div className="flex gap-2">
          <button type="button" onClick={onClose} className="btn flex-1">
            Agora não
          </button>
          <button type="submit" disabled={busy} className="btn btn-primary flex-1 disabled:opacity-50">
            {busy ? 'Salvando...' : 'Salvar senha'}
          </button>
        </div>
      </form>
    </div>
  );
};
