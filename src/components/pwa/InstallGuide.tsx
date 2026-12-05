import React, { useEffect, useState } from 'react';
import { create } from 'zustand';
import { Bell, Download, MoreVertical, PlusSquare, Share, Smartphone, WifiOff, X } from 'lucide-react';
import { Segmented, Sheet } from '../ui/kit';
import {
  InstallPlatform,
  canPromptInstall,
  detectPlatform,
  isInAppBrowser,
  isStandalone,
  markInstalled,
  onInstallChange,
  promptInstall,
  shouldShowInstallCard,
  snoozeInstallCard,
} from '../../utils/install';

/** Abre o passo a passo de qualquer lugar (Hoje, Ajustes, lembretes) */
export const useInstallGuide = create<{ open: boolean; platform: InstallPlatform | null; show: (p?: InstallPlatform) => void; hide: () => void }>()((set) => ({
  open: false,
  platform: null,
  show: (p) => set({ open: true, platform: p ?? null }),
  hide: () => set({ open: false }),
}));

const useCanPrompt = () => {
  const [can, setCan] = useState(canPromptInstall);
  useEffect(() => onInstallChange(() => setCan(canPromptInstall())), []);
  return can;
};

const PLATFORMS: { id: InstallPlatform; label: string }[] = [
  { id: 'ios', label: 'iPhone' },
  { id: 'android', label: 'Android' },
  { id: 'desktop', label: 'Computador' },
];

const Step: React.FC<{ n: number; children: React.ReactNode }> = ({ n, children }) => (
  <li className="flex gap-3 items-start">
    <span className="w-7 h-7 rounded-full border border-accent/60 text-accent text-[13px] font-bold flex items-center justify-center shrink-0 tabular">{n}</span>
    <span className="text-[14.5px] text-ink leading-relaxed pt-0.5">{children}</span>
  </li>
);

const Icon: React.FC<{ as: React.ComponentType<{ className?: string }> }> = ({ as: I }) => (
  <I className="w-4 h-4 inline -mt-0.5 mx-0.5 text-accent" aria-hidden="true" />
);

/** Passo a passo para instalar na tela de início, com o aparelho já escolhido */
export const InstallGuide: React.FC = () => {
  const { open, platform, hide } = useInstallGuide();
  const [tab, setTab] = useState<InstallPlatform>(() => detectPlatform());
  const canPrompt = useCanPrompt();
  const inApp = isInAppBrowser();
  const standalone = isStandalone();

  useEffect(() => {
    if (open) setTab(platform ?? detectPlatform());
  }, [open, platform]);

  const installNow = async () => {
    const ok = await promptInstall();
    if (ok) hide();
  };

  return (
    <Sheet isOpen={open} onClose={hide} title="Instalar na tela de início" subtitle="Grátis e sem loja: o Making Legends vira um ícone no seu celular." zIndex={115}>
      <div className="space-y-5 pt-1">
        {standalone ? (
          <p className="text-[14.5px] text-ink">Você já está usando o app instalado. Nada a fazer aqui.</p>
        ) : (
          <>
            <ul className="grid gap-2 text-[13.5px] text-ink2">
              <li className="flex gap-2 items-center">
                <Smartphone className="w-4 h-4 text-ok shrink-0" aria-hidden="true" /> Abre em tela cheia, como um app
              </li>
              <li className="flex gap-2 items-center">
                <WifiOff className="w-4 h-4 text-ok shrink-0" aria-hidden="true" /> Funciona sem internet e sincroniza depois
              </li>
              <li className="flex gap-2 items-center">
                <Bell className="w-4 h-4 text-ok shrink-0" aria-hidden="true" /> Lembretes das missões (no iPhone, só com o app instalado)
              </li>
            </ul>

            <Segmented options={PLATFORMS} value={tab} onChange={setTab} />

            {inApp && (
              <p className="card px-3.5 py-3 text-[13.5px] text-ink">
                Você abriu o link dentro de outro app. Toque nos três pontinhos ou no ícone de bússola e escolha <b>Abrir no navegador</b> (Safari no iPhone, Chrome no Android). Depois siga os passos.
              </p>
            )}

            {tab === 'ios' && (
              <ol className="space-y-3">
                <Step n={1}>
                  Abra <b>making-legends.vercel.app</b> no <b>Safari</b>.
                </Step>
                <Step n={2}>
                  Toque em <b>Compartilhar</b> <Icon as={Share} /> na barra de baixo (no iPad, fica em cima).
                </Step>
                <Step n={3}>
                  Role a lista e toque em <b>Adicionar à Tela de Início</b> <Icon as={PlusSquare} />.
                </Step>
                <Step n={4}>
                  Toque em <b>Adicionar</b>. Abra o Making Legends pelo ícone novo, e não mais pelo Safari.
                </Step>
              </ol>
            )}

            {tab === 'android' && (
              <>
                {canPrompt && (
                  <button type="button" onClick={() => void installNow()} className="btn btn-solid w-full">
                    <Download className="w-4 h-4" /> Instalar agora
                  </button>
                )}
                <ol className="space-y-3">
                  <Step n={1}>
                    Abra <b>making-legends.vercel.app</b> no <b>Chrome</b>.
                  </Step>
                  <Step n={2}>
                    Toque nos três pontinhos <Icon as={MoreVertical} /> no canto de cima.
                  </Step>
                  <Step n={3}>
                    Toque em <b>Instalar app</b> (em alguns aparelhos, <b>Adicionar à tela inicial</b>) e confirme.
                  </Step>
                </ol>
              </>
            )}

            {tab === 'desktop' && (
              <>
                {canPrompt && (
                  <button type="button" onClick={() => void installNow()} className="btn btn-solid w-full">
                    <Download className="w-4 h-4" /> Instalar agora
                  </button>
                )}
                <ol className="space-y-3">
                  <Step n={1}>
                    No <b>Chrome</b> ou no <b>Edge</b>, clique no ícone de instalar <Icon as={Download} /> no fim da barra de endereço.
                  </Step>
                  <Step n={2}>
                    Clique em <b>Instalar</b>. O app abre numa janela própria e ganha um atalho.
                  </Step>
                </ol>
                <p className="text-[13px] text-ink3">No Safari do Mac: menu Arquivo → Adicionar ao Dock.</p>
              </>
            )}

            <button
              type="button"
              onClick={() => {
                markInstalled();
                hide();
              }}
              className="btn btn-ghost w-full"
            >
              Já instalei
            </button>
          </>
        )}
      </div>
    </Sheet>
  );
};

/** Convite na tela Hoje: some quando o app está instalado, por 7 dias com "Agora não" ou para sempre com "Já instalei" */
export const InstallCard: React.FC = () => {
  const [visible, setVisible] = useState(() => shouldShowInstallCard());
  const show = useInstallGuide((s) => s.show);
  const guideOpen = useInstallGuide((s) => s.open);
  useEffect(() => {
    // Ao fechar o passo a passo, confere de novo (a pessoa pode ter tocado em "Já instalei")
    if (!guideOpen) setVisible(shouldShowInstallCard());
  }, [guideOpen]);
  useEffect(() => onInstallChange(() => setVisible(shouldShowInstallCard())), []);
  if (!visible) return null;

  return (
    <div className="card px-4 py-3 flex items-center gap-3">
      <Smartphone className="w-5 h-5 text-accent shrink-0" aria-hidden="true" />
      <button type="button" onClick={() => show()} className="min-w-0 flex-1 text-left">
        <span className="block text-[14px] font-semibold text-ink">Instale na tela de início</span>
        <span className="block text-[12.5px] text-ink2">Abre como app, funciona sem internet e libera os lembretes.</span>
      </button>
      <button type="button" onClick={() => show()} className="text-[13px] font-semibold text-accent shrink-0">
        Ver como
      </button>
      <button
        type="button"
        onClick={() => {
          snoozeInstallCard();
          setVisible(false);
        }}
        className="icon-btn -mr-2 shrink-0"
        aria-label="Agora não (volta em 7 dias)"
      >
        <X className="w-4 h-4" />
      </button>
    </div>
  );
};
