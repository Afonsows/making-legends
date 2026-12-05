import { supabase } from './supabase';

/**
 * FLUXOS DE CONTA (Portão E)
 * ─────────────────────────────────────────────────────────────
 * - Esqueci a senha: o Supabase manda um link; ao abrir, o app recebe
 *   o evento PASSWORD_RECOVERY e pede a senha nova.
 * - Confirmação de e-mail: se o projeto exigir, o cadastro volta sem
 *   sessão; o app avisa e oferece reenviar o e-mail.
 * - Excluir conta: chama a função `delete_my_account` do banco (ver
 *   supabase/migrations). Sem ela, apaga as linhas da pessoa e avisa
 *   que o login ainda precisa ser removido pelo painel.
 */

/** Para onde o link do e-mail volta (o próprio app). */
const appUrl = () => (typeof window !== 'undefined' ? `${window.location.origin}/` : undefined);

const isEmail = (email: string) => /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email.trim());

/** Mensagens do Supabase Auth em português. */
/** Botão "Entrar com Google": só aparece com VITE_GOOGLE_LOGIN=1 (provedor ligado no Supabase). */
export const googleLoginEnabled = (): boolean => import.meta.env.VITE_GOOGLE_LOGIN === '1';

export async function signInWithGoogle(): Promise<{ ok: boolean; message: string }> {
  const { error } = await supabase.auth.signInWithOAuth({
    provider: 'google',
    options: { redirectTo: window.location.origin },
  });
  return error ? { ok: false, message: friendlyAuthError(error) } : { ok: true, message: '' };
}

export function friendlyAuthError(err: unknown): string {
  const raw = (err as { message?: string })?.message || String(err || '');
  const msg = raw.toLowerCase();
  if (msg.includes('invalid login credentials')) return 'E-mail ou senha incorretos.';
  if (msg.includes('email not confirmed')) return 'Confirme o seu e-mail antes de entrar. Se não chegou, reenvie a confirmação.';
  if (msg.includes('already registered') || msg.includes('already been registered')) return 'Este e-mail já tem conta. Entre com a sua senha.';
  if (msg.includes('rate limit') || msg.includes('too many') || msg.includes('only request this after'))
    return 'Muitas tentativas seguidas. Espere alguns minutos e tente de novo.';
  if (msg.includes('password should be') || msg.includes('weak password')) return 'Senha fraca: use pelo menos 6 caracteres.';
  if (msg.includes('same password') || msg.includes('different from the old')) return 'A senha nova precisa ser diferente da atual.';
  if (msg.includes('provider is not enabled')) return 'Esse tipo de login ainda não está ligado.';
  if (msg.includes('failed to fetch') || msg.includes('network')) return 'Sem conexão. Confira a internet e tente de novo.';
  return raw || 'Algo deu errado. Tente de novo.';
}

export async function requestPasswordReset(email: string): Promise<{ ok: boolean; message: string }> {
  if (!isEmail(email)) return { ok: false, message: 'Digite o e-mail da sua conta.' };
  const { error } = await supabase.auth.resetPasswordForEmail(email.trim(), { redirectTo: appUrl() });
  if (error) return { ok: false, message: friendlyAuthError(error) };
  return {
    ok: true,
    message: `Se existir uma conta com ${email.trim()}, um link para criar uma senha nova chega em instantes. Confira também o spam.`,
  };
}

export async function updatePassword(password: string): Promise<{ ok: boolean; message: string }> {
  if (password.length < 6) return { ok: false, message: 'A senha precisa ter pelo menos 6 caracteres.' };
  const { error } = await supabase.auth.updateUser({ password });
  if (error) return { ok: false, message: friendlyAuthError(error) };
  return { ok: true, message: 'Senha nova salva. Você já está conectado.' };
}

export async function resendConfirmation(email: string): Promise<{ ok: boolean; message: string }> {
  if (!isEmail(email)) return { ok: false, message: 'Digite o e-mail do cadastro.' };
  const { error } = await supabase.auth.resend({ type: 'signup', email: email.trim(), options: { emailRedirectTo: appUrl() } });
  if (error) return { ok: false, message: friendlyAuthError(error) };
  return { ok: true, message: `E-mail de confirmação reenviado para ${email.trim()}.` };
}

/** Cadastro sem sessão = o projeto exige confirmar o e-mail. */
export const needsEmailConfirmation = (data: { user: unknown; session: unknown } | null | undefined): boolean =>
  Boolean(data?.user) && !data?.session;

export interface DeleteAccountResult {
  /** true = conta e dados apagados no servidor; false = só os dados (o login fica). */
  fullyDeleted: boolean;
  message: string;
}

/**
 * Apaga a conta da pessoa logada. Primeiro tenta a função do banco (apaga
 * login, perfil e missões de uma vez). Se ela ainda não existir, apaga as
 * linhas permitidas pelo RLS.
 */
export async function deleteMyAccount(userId: string): Promise<DeleteAccountResult> {
  const rpc = await supabase.rpc('delete_my_account');
  if (!rpc.error) {
    return { fullyDeleted: true, message: 'Conta e dados apagados. Obrigado por ter jogado.' };
  }
  const missions = await supabase.from('missions').delete().eq('user_id', userId);
  if (missions.error) throw new Error(friendlyAuthError(missions.error));
  const profile = await supabase.from('profiles').delete().eq('id', userId);
  if (profile.error) throw new Error(friendlyAuthError(profile.error));
  return {
    fullyDeleted: false,
    message: 'Seus dados foram apagados da nuvem. O e-mail de login fica registrado até a exclusão completa ser ativada no servidor.',
  };
}
