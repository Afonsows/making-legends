import React, { useState } from 'react';
import { supabase } from '../../services/supabase';
import { syncService } from '../../services/syncService';
import { useUserStore } from '../../state/useUserStore';
import { useHabitStore } from '../../state/useHabitStore';
import { X, Mail, Lock, Sparkles, LogOut, CheckCircle2, AlertCircle, Trash2 } from 'lucide-react';
import { friendlyAuthError, needsEmailConfirmation, requestPasswordReset, resendConfirmation } from '../../services/authFlows';
import { GoogleLoginButton } from './GoogleLoginButton';
import { DeleteAccountPanel } from './DeleteAccountPanel';
import { ConsentChecks, ConsentState, consentMissing } from '../legal/ConsentChecks';
import { LEGAL_VERSION } from '../legal/legalTexts';
import { soundFx } from '../../utils/audio';
import { SystemFrame } from '../ui/SystemFrame';

interface AuthModalProps {
  isOpen: boolean;
  onClose: () => void;
  currentUser: { email?: string; id?: string } | null;
  onLogout: () => void;
}

export const AuthModal: React.FC<AuthModalProps> = ({
  isOpen,
  onClose,
  currentUser,
  onLogout,
}) => {
  const { profile } = useUserStore();
  useHabitStore();

  const [mode, setMode] = useState<'login' | 'signup' | 'reset'>('signup');
  const [canResend, setCanResend] = useState(false);
  const [showDelete, setShowDelete] = useState(false);
  const [consent, setConsent] = useState<ConsentState>({ terms: false, health: false });
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [loading, setLoading] = useState(false);
  const [message, setMessage] = useState<{ text: string; type: 'success' | 'error' } | null>(null);

  if (!isOpen) return null;

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (mode === 'reset') {
      setLoading(true);
      setMessage(null);
      const res = await requestPasswordReset(email);
      setMessage({ text: res.message, type: res.ok ? 'success' : 'error' });
      setLoading(false);
      return;
    }
    if (!email || !password) return;

    setLoading(true);
    setMessage(null);
    setCanResend(false);

    try {
      if (mode === 'signup') {
        const missing = consentMissing(consent);
        if (missing) throw new Error(missing);
        const { data, error } = await supabase.auth.signUp({
          email,
          password,
          options: {
            data: {
              name: profile.name || 'Caçador',
            },
          },
        });

        if (error) throw error;
        if (data.user) useUserStore.getState().recordConsents({ terms: true, health: true }, LEGAL_VERSION);

        if (needsEmailConfirmation(data)) {
          // O projeto exige confirmar o e-mail: o progresso fica neste aparelho até entrar
          setCanResend(true);
          setMessage({
            text: `Enviamos um link de confirmação para ${email}. Confirme e depois entre com a sua senha: o progresso deste aparelho sobe para a nuvem.`,
            type: 'success',
          });
          setMode('login');
        } else if (data.user) {
          // Faz o primeiro sync do progresso local para a nuvem
          syncService.setUser(data.user.id);
          await syncService.sync();
          soundFx.playLevelUp();
          setMessage({
            text: 'Conta criada com sucesso! Seus dados e sequências estão sincronizados na nuvem.',
            type: 'success',
          });
          setTimeout(() => {
            onClose();
          }, 1500);
        }
      } else {
        const { data, error } = await supabase.auth.signInWithPassword({
          email,
          password,
        });

        if (error) throw error;

        if (data.user) {
          syncService.setUser(data.user.id);
          await syncService.sync();
          soundFx.playLevelUp();
          setMessage({
            text: 'Login realizado! Seu progresso foi restaurado.',
            type: 'success',
          });
          setTimeout(() => {
            onClose();
          }, 1200);
        }
      }
    } catch (err: unknown) {
      const text = friendlyAuthError(err);
      if (/confirme o seu e-mail/i.test(text)) setCanResend(true);
      setMessage({ text, type: 'error' });
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="modal-overlay z-[100] bg-black/85 animate-in fade-in duration-200">
      <div className="sys-window sys-blue w-full max-w-md p-6 space-y-4 my-auto z-[101]">
<div className="sys-bg" aria-hidden="true" />
<SystemFrame />

        {/* Header */}
        <div className="flex items-center justify-between border-b border-shinobi-border pb-3">
          <div className="flex items-center gap-2.5">
            <img src="/logo.png" alt="Making Legends" className="w-6 h-6 rounded-md border border-shinobi-crimson/50 object-cover" />
            <h3 className="font-cinzel text-base font-bold text-slate-100">
              {currentUser ? 'Conta conectada' : 'Salvar Progresso na Nuvem'}
            </h3>
          </div>
          <button
            onClick={onClose}
            className="p-1 text-slate-400 hover:text-slate-100 rounded-lg hover:bg-slate-800"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        {/* SE JÁ ESTIVER LOGADO */}
        {currentUser ? (
          <div className="space-y-4">
            <div className="bg-shinobi-bg p-4 rounded-xl border border-shinobi-border space-y-2 text-xs">
              <div className="flex items-center gap-2 text-shinobi-jade font-semibold">
                <CheckCircle2 className="w-4 h-4" /> Sincronização em Tempo Real Ativa
              </div>
              <p className="text-slate-300">
                Logado como: <strong>{currentUser.email}</strong>
              </p>
              <p className="text-slate-400 text-[11px]">
                Seu progresso do protocolo dos 66 dias, duelos e hábitos estão salvos com segurança no Supabase.
              </p>
            </div>

            {showDelete ? (
              <DeleteAccountPanel userId={currentUser.id || ''} onCancel={() => setShowDelete(false)} />
            ) : (
              <button
                type="button"
                onClick={() => setShowDelete(true)}
                className="w-full py-2 text-[11px] text-slate-500 hover:text-rose-400 flex items-center justify-center gap-1.5"
              >
                <Trash2 className="w-3.5 h-3.5" /> Excluir minha conta e meus dados
              </button>
            )}

            <button
              onClick={onLogout}
              className="w-full py-2.5 bg-rose-600/20 hover:bg-rose-600/30 border border-rose-600/50 text-rose-400 hover:text-rose-300 text-xs font-bold rounded-xl transition-colors flex items-center justify-center gap-2"
            >
              <LogOut className="w-4 h-4" /> Desconectar desta conta
            </button>
          </div>
        ) : (
          /* FORMULÁRIO DE LOGIN / CADASTRO */
          <>
          <form onSubmit={handleSubmit} className="space-y-4">
            <div className="flex items-center gap-1 bg-shinobi-bg p-1 rounded-xl border border-shinobi-border">
              <button
                type="button"
                onClick={() => setMode('signup')}
                className={`flex-1 py-1.5 rounded-lg text-xs font-bold transition-all ${
                  mode === 'signup'
                    ? 'bg-shinobi-gold text-shinobi-bg '
                    : 'text-slate-400 hover:text-slate-200'
                }`}
              >
                Criar Nova Conta
              </button>
              <button
                type="button"
                onClick={() => setMode('login')}
                className={`flex-1 py-1.5 rounded-lg text-xs font-bold transition-all ${
                  mode === 'login'
                    ? 'bg-shinobi-gold text-shinobi-bg '
                    : 'text-slate-400 hover:text-slate-200'
                }`}
              >
                Já Tenho Conta
              </button>
            </div>

            {message && (
              <div
                className={`p-3 rounded-xl border text-xs flex items-center gap-2 ${
                  message.type === 'success'
                    ? 'bg-emerald-950/40 border-emerald-500 text-emerald-300'
                    : 'bg-rose-950/40 border-rose-500 text-rose-300'
                }`}
              >
                {message.type === 'success' ? (
                  <CheckCircle2 className="w-4 h-4 flex-shrink-0" />
                ) : (
                  <AlertCircle className="w-4 h-4 flex-shrink-0" />
                )}
                <span>{message.text}</span>
              </div>
            )}

            <div className="space-y-3">
              <div>
                <label className="block text-xs font-semibold text-slate-300 mb-1">
                  E-mail
                </label>
                <div className="relative">
                  <Mail className="w-4 h-4 text-slate-500 absolute left-3 top-1/2 -translate-y-1/2" />
                  <input
                    type="email"
                    required
                    placeholder="seu.email@exemplo.com"
                    value={email}
                    onChange={(e) => setEmail(e.target.value)}
                    className="w-full bg-shinobi-bg border border-shinobi-border rounded-xl pl-9 pr-3.5 py-2 text-xs text-slate-100 placeholder:text-slate-600 focus:outline-none focus:border-shinobi-gold transition-colors"
                  />
                </div>
              </div>

              {mode !== 'reset' && (
              <div>
                <label className="block text-xs font-semibold text-slate-300 mb-1">
                  Senha
                </label>
                <div className="relative">
                  <Lock className="w-4 h-4 text-slate-500 absolute left-3 top-1/2 -translate-y-1/2" />
                  <input
                    type="password"
                    required
                    minLength={6}
                    placeholder="Mínimo de 6 caracteres"
                    value={password}
                    onChange={(e) => setPassword(e.target.value)}
                    className="w-full bg-shinobi-bg border border-shinobi-border rounded-xl pl-9 pr-3.5 py-2 text-xs text-slate-100 placeholder:text-slate-600 focus:outline-none focus:border-shinobi-gold transition-colors"
                  />
                </div>
              </div>
              )}
            </div>

            {mode === 'signup' && <ConsentChecks value={consent} onChange={setConsent} compact />}

            <div className="flex items-center justify-between gap-3 text-[11px]">
              {mode === 'login' && (
                <button type="button" onClick={() => { setMode('reset'); setMessage(null); }} className="text-slate-400 hover:text-slate-100 underline-offset-2 hover:underline">
                  Esqueci a senha
                </button>
              )}
              {mode === 'reset' && (
                <button type="button" onClick={() => { setMode('login'); setMessage(null); }} className="text-slate-400 hover:text-slate-100">
                  ← Voltar para entrar
                </button>
              )}
              {canResend && mode !== 'reset' && (
                <button
                  type="button"
                  disabled={loading}
                  onClick={async () => {
                    setLoading(true);
                    const res = await resendConfirmation(email);
                    setMessage({ text: res.message, type: res.ok ? 'success' : 'error' });
                    setLoading(false);
                  }}
                  className="ml-auto text-shinobi-gold hover:underline"
                >
                  Reenviar confirmação
                </button>
              )}
            </div>

            <button
              type="submit"
              disabled={loading}
              className="w-full py-3 bg-shinobi-crimson text-onaccent font-bold text-xs rounded-xl hover:opacity-95 transition-all flex items-center justify-center gap-2 disabled:opacity-50"
            >
              {loading ? (
                <span>{mode === 'reset' ? 'Enviando...' : 'Sincronizando com a nuvem...'}</span>
              ) : (
                <>
                  <Sparkles className="w-4 h-4" />
                  <span>{mode === 'signup' ? 'Cadastrar & Sincronizar' : mode === 'reset' ? 'Enviar link para nova senha' : 'Entrar na Conta'}</span>
                </>
              )}
            </button>
          </form>
          {mode !== 'reset' && (
            <div className="mt-4">
              <GoogleLoginButton />
            </div>
          )}
          </>
        )}
      </div>
    </div>
  );
};
