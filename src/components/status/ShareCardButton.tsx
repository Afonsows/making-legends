import React, { useEffect, useState } from 'react';
import { Download, Share2 } from 'lucide-react';
import { useUserStore } from '../../state/useUserStore';
import { useTheme } from '../../theme/ThemeContext';
import { systemTheme } from '../../theme/system.theme';
import { letterOfRankId } from '../../core/ranks';
import { PillarId } from '../../theme/types';
import { Sheet } from '../ui/kit';
import { ShareCardData, downloadBlob, renderShareCard, shareOrDownload } from '../../utils/shareCard';

const PILLAR_ORDER: PillarId[] = ['taijutsu', 'chakra', 'espirito', 'ninjutsu', 'genjutsu'];

/** Monta os dados do cartão a partir do perfil. */
function useCardData(headline?: string): ShareCardData {
  const profile = useUserStore((s) => s.profile);
  const { theme } = useTheme();
  const rankId = profile.currentRankId;
  const hunter = theme.ranks[rankId];
  const ranks = profile.attributeRanks;
  return {
    name: profile.name || 'Caçador',
    hunterLetter: letterOfRankId(rankId),
    hunterLabel: hunter?.name || `Caçador Rank ${letterOfRankId(rankId)}`,
    hunterColor: hunter?.titleColor || '#58A6FF',
    level: profile.level,
    streak: profile.currentStreak || 0,
    bestStreak: profile.bestStreak || 0,
    attributes: PILLAR_ORDER.map((id) => {
      const letter = ranks?.[id] || 'E';
      return {
        label: theme.pillars[id].name,
        letter,
        color: theme.pillars[id].color,
        rankColor: systemTheme.missionRanks[letter].color,
      };
    }),
    headline,
    dateLabel: new Date().toLocaleDateString('pt-BR', { day: '2-digit', month: 'long', year: 'numeric' }),
  };
}

/**
 * Botão "Compartilhar nos stories": gera a imagem, mostra a prévia e só então
 * abre o menu de compartilhar (no iPhone o menu precisa nascer de um toque).
 */
export const ShareCardButton: React.FC<{ headline?: string; className?: string; label?: string }> = ({
  headline,
  className = 'btn btn-ghost w-full',
  label = 'Compartilhar nos stories',
}) => {
  const data = useCardData(headline);
  const [open, setOpen] = useState(false);
  const [blob, setBlob] = useState<Blob | null>(null);
  const [url, setUrl] = useState<string | null>(null);
  const [status, setStatus] = useState<string | null>(null);

  useEffect(() => () => (url ? URL.revokeObjectURL(url) : undefined), [url]);

  const generate = async () => {
    setOpen(true);
    setStatus(null);
    setBlob(null);
    try {
      const b = await renderShareCard(data);
      setBlob(b);
      setUrl(URL.createObjectURL(b));
    } catch {
      setStatus('Não deu para gerar a imagem neste aparelho.');
    }
  };

  const fileName = `making-legends-rank-${data.hunterLetter}.png`;

  const share = async () => {
    if (!blob) return;
    const result = await shareOrDownload(blob, fileName);
    if (result === 'downloaded') setStatus('Imagem baixada. Abra os stories e escolha da galeria.');
    if (result === 'shared') setStatus('Pronto!');
  };

  return (
    <>
      <button type="button" onClick={() => void generate()} className={className}>
        <Share2 className="w-4 h-4" /> {label}
      </button>
      <Sheet isOpen={open} onClose={() => setOpen(false)} title="Cartão para stories" subtitle="1080 × 1920, pronto para Instagram e WhatsApp" zIndex={120}>
        <div className="space-y-4">
          <div className="mx-auto w-[220px] aspect-[9/16] rounded-lg overflow-hidden border border-line bg-black/40 flex items-center justify-center">
            {url ? <img src={url} alt="Prévia do cartão com o seu rank" className="w-full h-full object-cover" /> : <span className="text-[13px] text-ink3">Gerando...</span>}
          </div>
          {status && <p className="text-[13px] text-ink2 text-center">{status}</p>}
          <div className="flex gap-2">
            <button type="button" className="btn flex-1" disabled={!blob} onClick={() => blob && downloadBlob(blob, fileName)}>
              <Download className="w-4 h-4" /> Baixar
            </button>
            <button type="button" className="btn btn-primary flex-1" disabled={!blob} onClick={() => void share()}>
              <Share2 className="w-4 h-4" /> Compartilhar
            </button>
          </div>
        </div>
      </Sheet>
    </>
  );
};
