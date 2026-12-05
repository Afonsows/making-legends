import React from 'react';
import { BarChart3, Bell, ChevronRight, Cloud, CloudOff, Crown, Download, FileText, ShieldCheck, Smartphone } from 'lucide-react';
import { useAccessState } from '../../state/billingSelectors';
import { useBillingStore } from '../../state/useBillingStore';
import { accessLabel } from '../../core/billing';
import { useUserStore } from '../../state/useUserStore';
import { ThemeMode, useUIStore } from '../../state/useUIStore';
import { Segmented, Sheet, Switch } from '../ui/kit';
import { appVersionLabel } from '../../utils/appUpdates';
import { downloadBackupFile } from '../../utils/backup';
import { isStandalone } from '../../utils/install';
import { useInstallGuide } from '../pwa/InstallGuide';
import { useAdminStore } from '../../state/useAdminStore';

interface SettingsSheetProps {
  isOpen: boolean;
  onClose: () => void;
  onOpenNotifications: () => void;
  onOpenAuth: () => void;
  /** Painel do Sistema (só para a conta do dono) */
  onOpenMetrics: () => void;
  isCloudSynced: boolean;
  accountEmail?: string;
}

const THEME_OPTIONS: { id: ThemeMode; label: string }[] = [
  { id: 'system', label: 'Sistema' },
  { id: 'light', label: 'Claro' },
  { id: 'dark', label: 'Escuro' },
];

const Row: React.FC<{
  icon: React.ComponentType<{ className?: string }>;
  title: string;
  detail: string;
  onClick: () => void;
}> = ({ icon: Icon, title, detail, onClick }) => (
  <button
    type="button"
    onClick={onClick}
    className="w-full flex items-center gap-3 py-3.5 text-left border-t border-line first:border-t-0"
  >
    <Icon className="w-5 h-5 text-ink2 shrink-0" />
    <span className="min-w-0 flex-1">
      <span className="block text-[15px] font-semibold text-ink">{title}</span>
      <span className="block text-[13px] text-ink2 truncate">{detail}</span>
    </span>
    <ChevronRight className="w-4 h-4 text-ink3 shrink-0" />
  </button>
);

/** Ajustes: aparência, sons, lembretes e conta — tudo que antes ficava espalhado no cabeçalho. */
export const SettingsSheet: React.FC<SettingsSheetProps> = ({
  isOpen,
  onClose,
  onOpenNotifications,
  onOpenAuth,
  onOpenMetrics,
  isCloudSynced,
  accountEmail,
}) => {
  const isAdmin = useAdminStore((s) => s.isAdmin);
  const showInstall = useInstallGuide((s) => s.show);
  const { themeMode, setThemeMode } = useUIStore();
  const soundEnabled = useUserStore((s) => s.profile.notificationSettings.soundEnabled !== false);
  const remindersOn = useUserStore((s) => s.profile.notificationSettings.enabled);
  const updateNotifications = useUserStore((s) => s.updateNotifications);
  const access = useAccessState();
  const openPaywall = useBillingStore((s) => s.openPaywall);

  return (
    <Sheet isOpen={isOpen} onClose={onClose} title="Ajustes">
      <div className="space-y-6 pt-1">
        <section>
          <div className="t-label mb-2.5">Aparência</div>
          <Segmented options={THEME_OPTIONS} value={themeMode} onChange={setThemeMode} />
        </section>

        <section>
          <div className="t-label mb-1">Preferências</div>
          <div className="flex items-center gap-3 py-3.5">
            <span className="min-w-0 flex-1">
              <span className="block text-[15px] font-semibold text-ink">Sons</span>
              <span className="block text-[13px] text-ink2">Efeitos ao concluir missões e subir de nível</span>
            </span>
            <Switch checked={soundEnabled} onChange={(next) => updateNotifications({ soundEnabled: next })} label="Sons" />
          </div>
          <Row
            icon={Bell}
            title="Lembretes"
            detail={remindersOn ? 'Ativados' : 'Desativados'}
            onClick={() => {
              onClose();
              onOpenNotifications();
            }}
          />
          {access.billingEnabled && (
            <Row
              icon={Crown}
              title="Plano"
              detail={accessLabel(access)}
              onClick={() => {
                if (access.lifetime) return;
                onClose();
                openPaywall(null);
              }}
            />
          )}
          <Row
            icon={isCloudSynced ? Cloud : CloudOff}
            title="Conta e sincronização"
            detail={isCloudSynced ? accountEmail || 'Sincronizado na nuvem' : 'Salvo só neste aparelho'}
            onClick={() => {
              onClose();
              onOpenAuth();
            }}
          />
        </section>

        {(!isStandalone() || isAdmin) && (
          <section>
            <div className="t-label mb-1">App</div>
            {!isStandalone() && (
              <Row
                icon={Smartphone}
                title="Instalar na tela de início"
                detail="Abre como app, funciona sem internet e libera os lembretes"
                onClick={() => {
                  onClose();
                  showInstall();
                }}
              />
            )}
            {isAdmin && (
              <Row
                icon={BarChart3}
                title="Painel do Sistema"
                detail="Quem usa, quem volta e quem paga (só você vê)"
                onClick={() => {
                  onClose();
                  onOpenMetrics();
                }}
              />
            )}
          </section>
        )}

        <section>
          <div className="t-label mb-1">Seus dados</div>
          <Row
            icon={Download}
            title="Baixar cópia de segurança"
            detail="Arquivo com seus dados deste aparelho e a cópia da nuvem"
            onClick={downloadBackupFile}
          />
          <Row icon={ShieldCheck} title="Política de Privacidade" detail="O que o app guarda e os seus direitos (LGPD)" onClick={() => window.open('/privacidade', '_blank')} />
          <Row icon={FileText} title="Termos de uso" detail="Regras do app; não substitui orientação de saúde" onClick={() => window.open('/termos', '_blank')} />
        </section>

        {/* Mesma versão nos dois aparelhos = mesmos recursos e mesmos dados */}
        <p className="text-[12px] text-ink3 text-center tabular pb-1">Versão {appVersionLabel()}</p>
      </div>
    </Sheet>
  );
};
