/** Prefixos das chaves que o app grava neste aparelho. */
const APP_PREFIXES = ['shinobi_', 'making-legends', 'ml_'];

/** Apaga tudo que o app guardou neste aparelho (usado ao excluir a conta). */
export function wipeLocalAppData(): void {
  if (typeof localStorage === 'undefined') return;
  const keys: string[] = [];
  for (let i = 0; i < localStorage.length; i++) {
    const key = localStorage.key(i);
    if (key && APP_PREFIXES.some((p) => key.startsWith(p))) keys.push(key);
  }
  keys.forEach((k) => localStorage.removeItem(k));
}
