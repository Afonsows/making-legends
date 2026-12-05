/**
 * CÓPIAS DE SEGURANÇA
 * ─────────────────────────────────────────────────────────────
 * - Antes da primeira sincronização de uma versão que muda o formato dos
 *   dados, o app guarda neste aparelho uma cópia do que estava na nuvem
 *   (perfil + missões), uma vez por conta.
 * - Em Ajustes dá para baixar um arquivo com essa cópia e com os dados
 *   deste aparelho (também serve para levar os seus dados com você).
 */

/** Muda quando uma versão nova mexer no formato dos dados salvos. */
export const DATA_FORMAT_TAG = 'diario1';

const cloudKey = (userId: string) => `ml_cloud_backup_${DATA_FORMAT_TAG}_${userId}`;

/** Chaves do app no armazenamento local (os stores). */
const LOCAL_PREFIXES = ['shinobi_', 'making-legends'];

export interface CloudBackup {
  exportedAt: string;
  tag: string;
  profile: unknown;
  missions: unknown[];
}

/** Guarda a cópia da nuvem só na primeira vez (não sobrescreve). */
export function saveCloudBackupOnce(userId: string, profile: unknown, missions: unknown[]): boolean {
  if (!userId || !profile || typeof localStorage === 'undefined') return false;
  try {
    if (localStorage.getItem(cloudKey(userId))) return false;
    const backup: CloudBackup = { exportedAt: new Date().toISOString(), tag: DATA_FORMAT_TAG, profile, missions };
    localStorage.setItem(cloudKey(userId), JSON.stringify(backup));
    return true;
  } catch {
    // Sem espaço ou sem acesso: a sincronização segue normalmente
    return false;
  }
}

export function readCloudBackups(): Record<string, CloudBackup> {
  const out: Record<string, CloudBackup> = {};
  if (typeof localStorage === 'undefined') return out;
  for (let i = 0; i < localStorage.length; i++) {
    const key = localStorage.key(i);
    if (!key || !key.startsWith('ml_cloud_backup_')) continue;
    try {
      out[key] = JSON.parse(localStorage.getItem(key) || 'null');
    } catch {
      /* cópia ilegível: ignora */
    }
  }
  return out;
}

/** Tudo que o app guarda neste aparelho, mais as cópias da nuvem. */
export function buildBackupFile(): string {
  const local: Record<string, unknown> = {};
  if (typeof localStorage !== 'undefined') {
    for (let i = 0; i < localStorage.length; i++) {
      const key = localStorage.key(i);
      if (!key || !LOCAL_PREFIXES.some((p) => key.startsWith(p))) continue;
      const raw = localStorage.getItem(key);
      try {
        local[key] = JSON.parse(raw || 'null');
      } catch {
        local[key] = raw;
      }
    }
  }
  return JSON.stringify({ app: 'making-legends', exportedAt: new Date().toISOString(), local, cloudBackups: readCloudBackups() }, null, 2);
}

/** Baixa o arquivo de cópia (no iPhone abre a folha de compartilhar/salvar). */
export function downloadBackupFile(): void {
  const blob = new Blob([buildBackupFile()], { type: 'application/json' });
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = `making-legends-backup-${new Date().toISOString().slice(0, 10)}.json`;
  document.body.appendChild(a);
  a.click();
  a.remove();
  setTimeout(() => URL.revokeObjectURL(url), 2000);
}
