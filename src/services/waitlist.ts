import { supabase } from './supabase';

export type WaitlistResult = 'ok' | 'email' | 'consent' | 'error';

/** Entra na lista de espera (public.waitlist só aceita inserir, e só com consentimento) */
export async function joinWaitlist(input: { name: string; email: string; consent: boolean; source?: string }): Promise<WaitlistResult> {
  const email = input.email.trim().toLowerCase();
  if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) return 'email';
  if (!input.consent) return 'consent';
  const source = (input.source || new URLSearchParams(window.location.search).get('origem') || document.referrer || 'direto').slice(0, 120);
  const { error } = await supabase.from('waitlist').insert({ email, name: input.name.trim() || null, consent: true, source });
  // E-mail repetido também conta como "já está na lista"
  return !error || error.code === '23505' ? 'ok' : 'error';
}

export const WAITLIST_ERRORS: Record<Exclude<WaitlistResult, 'ok'>, string> = {
  email: 'Digite um e-mail válido.',
  consent: 'Marque a autorização para entrar na lista.',
  error: 'Não deu para salvar agora. Tente de novo em alguns minutos.',
};
