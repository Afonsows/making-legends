// Instalar na tela de início (Portão B): descobre o aparelho, guarda o pedido de
// instalação do Chrome/Android e lembra quando a pessoa pediu para não ver o convite.

export type InstallPlatform = 'ios' | 'android' | 'desktop';

interface BeforeInstallPromptEvent extends Event {
  prompt: () => Promise<void>;
  userChoice: Promise<{ outcome: 'accepted' | 'dismissed' }>;
}

let deferred: BeforeInstallPromptEvent | null = null;
const listeners = new Set<() => void>();
const notify = () => listeners.forEach((fn) => fn());

/** Chamar uma vez, cedo: o Chrome dispara o evento logo no carregamento */
export function initInstallCapture(): void {
  if (typeof window === 'undefined') return;
  window.addEventListener('beforeinstallprompt', (e) => {
    e.preventDefault();
    deferred = e as BeforeInstallPromptEvent;
    notify();
  });
  window.addEventListener('appinstalled', () => {
    deferred = null;
    markInstalled();
    notify();
  });
}

export const onInstallChange = (fn: () => void): (() => void) => {
  listeners.add(fn);
  return () => listeners.delete(fn);
};

/** O botão "Instalar agora" funciona neste navegador (Chrome, Edge, Samsung Internet) */
export const canPromptInstall = (): boolean => deferred !== null;

export async function promptInstall(): Promise<boolean> {
  if (!deferred) return false;
  const ev = deferred;
  deferred = null;
  notify();
  await ev.prompt();
  const choice = await ev.userChoice.catch(() => ({ outcome: 'dismissed' as const }));
  if (choice.outcome === 'accepted') markInstalled();
  return choice.outcome === 'accepted';
}

/** Aberto pelo ícone da tela de início (já instalado) */
export function isStandalone(): boolean {
  if (typeof window === 'undefined') return false;
  const nav = window.navigator as Navigator & { standalone?: boolean };
  return Boolean(nav.standalone) || window.matchMedia?.('(display-mode: standalone)').matches === true;
}

export function detectPlatform(ua: string = typeof navigator === 'undefined' ? '' : navigator.userAgent, touchPoints = typeof navigator === 'undefined' ? 0 : navigator.maxTouchPoints || 0): InstallPlatform {
  if (/iPhone|iPad|iPod/i.test(ua)) return 'ios';
  // iPad com iPadOS se apresenta como Mac, mas tem toque
  if (/Macintosh/i.test(ua) && touchPoints > 1) return 'ios';
  if (/Android/i.test(ua)) return 'android';
  return 'desktop';
}

/** Navegador dentro de outro app (Instagram, Facebook, TikTok...): não instala; precisa abrir no Safari ou Chrome */
export const isInAppBrowser = (ua: string = typeof navigator === 'undefined' ? '' : navigator.userAgent): boolean =>
  /Instagram|FBAN|FBAV|FB_IAB|TikTok|musical_ly|Line\/|Twitter|LinkedInApp|Snapchat|GSA\//i.test(ua);

const KEY = 'ml-install';
interface InstallPrefs {
  snoozedUntil?: string;
  installed?: boolean;
}
const read = (): InstallPrefs => {
  try {
    return JSON.parse(localStorage.getItem(KEY) || '{}') as InstallPrefs;
  } catch {
    return {};
  }
};
const write = (p: InstallPrefs) => {
  try {
    localStorage.setItem(KEY, JSON.stringify({ ...read(), ...p }));
  } catch {
    /* modo privado */
  }
};

export const markInstalled = () => write({ installed: true });

/** "Agora não": o convite some por 7 dias */
export const snoozeInstallCard = (days = 7, now: Date = new Date()) =>
  write({ snoozedUntil: new Date(now.getTime() + days * 86400000).toISOString() });

/** Mostrar o convite na tela Hoje? */
export function shouldShowInstallCard(now: Date = new Date(), prefs: InstallPrefs = read(), standalone: boolean = isStandalone()): boolean {
  if (standalone || prefs.installed) return false;
  if (prefs.snoozedUntil && Date.parse(prefs.snoozedUntil) > now.getTime()) return false;
  return true;
}
