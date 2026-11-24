import React, { useState } from 'react';
import { teachingCards } from '../../core/cardsData';
import { useUserStore } from '../../state/useUserStore';
import { useTheme } from '../../theme/ThemeContext';
import { TeachingCard } from '../../core/types';
import { PillarId } from '../../theme/types';
import { TeachingCardModal } from './TeachingCardModal';
import { WeeklyLeague } from './WeeklyLeague';
import {
  BookOpen,
  Sparkles,
  Lock,
  CheckCircle2,
  Trophy,
  Users,
  Medal,
  Share2,
  Crown,
  Flame,
  Zap
} from 'lucide-react';
import { soundFx } from '../../utils/audio';

export const TeachingCardsView: React.FC = () => {
  const { profile } = useUserStore();
  const { theme, getPillar } = useTheme();

  const [selectedPillar, setSelectedPillar] = useState<PillarId | 'all'>('all');
  const [activeTab, setActiveTab] = useState<'cards' | 'leagues'>('cards');
  const [activeCardModal, setActiveCardModal] = useState<TeachingCard | null>(null);

  // Registros são liberados pelos Dias Cumpridos acumulados (nunca se perdem)
  const completedDays = Object.values(profile.dayLog || {}).filter((d) => d.completed).length;
  const currentDay = Math.max(1, completedDays);

  const unlockedCardsList = teachingCards.filter((card) => card.unlockedDay <= currentDay);
  const unlockedCount = unlockedCardsList.length;
  const totalCards = teachingCards.length;

  const filteredCards = [...teachingCards]
    .filter((card) => {
      if (selectedPillar !== 'all' && card.pillarId !== selectedPillar) return false;
      return true;
    })
    .sort((a, b) => a.unlockedDay - b.unlockedDay);

  const pillarsList: { id: PillarId | 'all'; label: string }[] = [
    { id: 'all', label: 'Todos' },
    { id: 'taijutsu', label: '🥋 Corpo' },
    { id: 'ninjutsu', label: '📜 Mente' },
    { id: 'chakra', label: '⚡ Disciplina' },
    { id: 'espirito', label: '🛡️ Confiança' },
    { id: 'genjutsu', label: '👁️ Foco' },
  ];

  return (
    <div className="pb-nav pt-3 max-w-4xl mx-auto px-4 space-y-4">
      {/* Header com Seletor de Aba */}
      <div className="pergaminho-bg rounded-2xl border border-shinobi-border p-4 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        <div className="flex items-center gap-3">
          <img
            src="/logo.png"
            alt="Making Legends"
            className="w-10 h-10 rounded-xl border border-shinobi-crimson/40 object-cover shrink-0 hidden sm:block"
          />
          <div>
            <h2 className="font-cinzel text-lg sm:text-xl font-bold text-slate-100 flex items-center gap-2">
              <span>Registros & Liga</span>
            </h2>
            <p className="text-xs text-slate-400 mt-0.5">
              Cartões colecionáveis de sabedoria prática e ranking semanal da Temporada 1.
            </p>
          </div>
        </div>

        {/* Alternador de Modo */}
        <div className="flex items-center gap-1 bg-shinobi-bg p-1 rounded-xl border border-shinobi-border self-start sm:self-center">
          <button
            onClick={() => setActiveTab('cards')}
            className={`px-3 py-1.5 rounded-lg text-xs font-semibold transition-all flex items-center gap-1.5 cursor-pointer ${
              activeTab === 'cards'
                ? 'bg-shinobi-gold text-shinobi-bg font-bold'
                : 'text-slate-400 hover:text-slate-200'
            }`}
          >
            <BookOpen className="w-3.5 h-3.5" />
            <span>Coleção ({unlockedCount}/{totalCards})</span>
          </button>
          <button
            onClick={() => setActiveTab('leagues')}
            className={`px-3 py-1.5 rounded-lg text-xs font-semibold transition-all flex items-center gap-1.5 cursor-pointer ${
              activeTab === 'leagues'
                ? 'bg-shinobi-gold text-shinobi-bg font-bold'
                : 'text-slate-400 hover:text-slate-200'
            }`}
          >
            <Trophy className="w-3.5 h-3.5" />
            <span>Liga Prata III</span>
          </button>
        </div>
      </div>

      {/* ABA 1: PERGAMINHOS DE ENSINAMENTO */}
      {activeTab === 'cards' && (
        <div className="space-y-3">
          {/* Filtro de Pilares */}
          <div className="flex items-center gap-1.5 overflow-x-auto pb-1 no-scrollbar">
            {pillarsList.map((p) => (
              <button
                key={p.id}
                onClick={() => setSelectedPillar(p.id)}
                className={`px-3 py-1 rounded-xl text-xs whitespace-nowrap transition-all border font-semibold cursor-pointer ${
                  selectedPillar === p.id
                    ? 'bg-slate-900 border border-shinobi-gold text-shinobi-gold font-bold scale-105'
                    : 'bg-slate-900/90 border border-slate-700 text-slate-300 hover:text-white hover:border-slate-500'
                }`}
              >
                {p.label}
              </button>
            ))}
          </div>

          {/* Grid Compacta de Cartões Colecionáveis com Design Contrastante por Raridade */}
          <div className="grid grid-cols-2 sm:grid-cols-3 md:grid-cols-4 gap-2.5 sm:gap-3">
            {filteredCards.map((card) => {
              const isUnlocked = card.unlockedDay <= currentDay;
              const pillar = getPillar(card.pillarId);

              // 1. ESTILOS VISUAIS FORTEMENTE CONTRASTANTES POR RARIDADE
              const rarityTheme = {
                common: {
                  container: isUnlocked
                    ? 'bg-surface/90 border border-accent/40 hover:border-accent shadow-[0_0_16px_-8px_rgb(var(--accent)/calc(0.8*var(--glow)))] '
                    : 'bg-slate-950/70 border border-slate-850 opacity-40 grayscale',
                  badge: 'bg-accent/10 text-accent border border-accent/50',
                  badgeText: 'COMUM',
                  titleColor: 'text-slate-200 group-hover:text-white',
                  cornerGlyph: null,
                  kanjiGlow: 'opacity-10 text-accent',
                  glowEffect: '',
                  accentTag: '◆ Fundamento',
                  accentColor: 'text-accent',
                },
                rare: {
                  container: isUnlocked
                    ? ' bg-arcane/10 border border-arcane/80 hover:border-arcane shadow-[0_0_18px_-8px_rgb(var(--arcane)/calc(0.9*var(--glow)))] '
                    : 'bg-slate-950/70 border border-cyan-900/40 opacity-40 grayscale',
                  badge: 'bg-arcane/15 text-arcane border border-arcane font-bold ',
                  badgeText: '◆ RARO',
                  titleColor: 'text-ink group-hover:text-arcane',
                  cornerGlyph: '◆',
                  kanjiGlow: 'opacity-15 text-arcane group-hover:opacity-25',
                  glowEffect: '',
                  accentTag: '◆ Poder oculto',
                  accentColor: 'text-arcane',
                },
                legendary: {
                  container: isUnlocked
                    ? ' bg-[#3a1b02] border border-amber-400 hover:border-amber-300 '
                    : 'bg-slate-950/70 border border-amber-900/40 opacity-40 grayscale',
                  badge: ' bg-amber-500 text-slate-950 font-black border border-amber-300 ',
                  badgeText: '◆ LENDÁRIO',
                  titleColor: 'text-amber-100 group-hover:text-amber-300 font-extrabold',
                  cornerGlyph: '❖',
                  kanjiGlow: 'opacity-20 text-amber-400 group-hover:opacity-35',
                  glowEffect: '',
                  accentTag: '◆ Rank S',
                  accentColor: 'text-amber-400',
                },
              }[card.rarity];

              return (
                <div
                  key={card.id}
                  onClick={() => {
                    if (isUnlocked) {
                      soundFx.playButtonClick();
                      setActiveCardModal(card);
                    }
                  }}
                  className={`p-3 rounded-2xl transition-all relative overflow-hidden flex flex-col justify-between group ${
                    isUnlocked ? 'cursor-pointer' : 'cursor-not-allowed'
                  } ${rarityTheme.container}`}
                >
                  {/* Cantoneiras Estilizadas para Lendários e Raros */}
                  {rarityTheme.cornerGlyph && isUnlocked && (
                    <>
                      <span className="absolute top-1.5 left-1.5 text-[8px] opacity-60 font-mono select-none" style={{ color: card.rarity === 'legendary' ? '#FFD23F' : '#B270FF' }}>
                        {rarityTheme.cornerGlyph}
                      </span>
                      <span className="absolute top-1.5 right-1.5 text-[8px] opacity-60 font-mono select-none" style={{ color: card.rarity === 'legendary' ? '#FFD23F' : '#B270FF' }}>
                        {rarityTheme.cornerGlyph}
                      </span>
                    </>
                  )}

                  {/* Kanji Watermark visível */}
                  {card.kanji && (
                    <div className={`absolute right-1.5 bottom-1 text-3xl font-black font-wide select-none pointer-events-none transition-opacity ${rarityTheme.kanjiGlow}`}>
                      {card.kanji}
                    </div>
                  )}

                  <div className="space-y-2 relative z-10">
                    {/* Linha 1: Badge de Raridade Destacado + Selo de Desbloqueio/Dia */}
                    <div className="flex items-center justify-between gap-1">
                      <span className={`text-[8px] font-mono tracking-wider px-1.5 py-0.5 rounded uppercase ${rarityTheme.badge}`}>
                        {rarityTheme.badgeText}
                      </span>

                      {isUnlocked ? (
                        <span className="text-[9px] font-mono font-bold text-emerald-400 flex items-center gap-0.5">
                          <CheckCircle2 className="w-3 h-3" /> Dia de Perseverança #{card.unlockedDay}
                        </span>
                      ) : (
                        <span className="text-[9px] font-mono text-slate-500 flex items-center gap-0.5">
                          <Lock className="w-3 h-3" /> {card.unlockedDay - completedDays} {card.unlockedDay - completedDays === 1 ? 'dia' : 'dias'}
                        </span>
                      )}
                    </div>

                    {/* Linha 2: Badge do Pilar */}
                    <div className="flex items-center gap-1">
                      <span
                        className="text-[9px] font-mono font-bold px-1.5 py-0.5 rounded border flex items-center gap-1 truncate"
                        style={{
                          color: pillar.color,
                          borderColor: `${pillar.color}40`,
                          backgroundColor: `${pillar.color}15`,
                        }}
                      >
                        <span>{pillar.badgeIcon}</span>
                        <span className="truncate">{pillar.name}</span>
                      </span>
                    </div>

                    {/* TÍTULO DO PERGAMINHO (HERO PRINCIPAL DO CARD) */}
                    <div className="pt-0.5">
                      <h4 className={`font-cinzel text-xs sm:text-sm font-bold leading-tight line-clamp-2 transition-colors ${rarityTheme.titleColor}`}>
                        {card.title}
                      </h4>
                      <p className="text-[10px] text-slate-400 mt-0.5 font-mono truncate">
                        {card.concept}
                      </p>
                    </div>
                  </div>

                  {/* Rodapé Compacto com Sub-rótulo */}
                  <div className="mt-2.5 pt-2 border-t border-white/10 flex items-center justify-between text-[9px] font-mono relative z-10">
                    <span className={`font-semibold ${rarityTheme.accentColor}`}>
                      {rarityTheme.accentTag}
                    </span>
                    <span className="text-slate-400">
                      {isUnlocked ? 'Ver Card ➔' : 'Bloqueado'}
                    </span>
                  </div>
                </div>
              );
            })}
          </div>
        </div>
      )}

      {/* ABA 2: LIGA SEMANAL (real, baseada nos seus Dias Cumpridos) */}
      {activeTab === 'leagues' && <WeeklyLeague />}

      {/* Modal de Leitura e Compartilhamento Instagram do Cartão */}
      {activeCardModal && (
        <TeachingCardModal
          card={activeCardModal}
          onClose={() => setActiveCardModal(null)}
        />
      )}
    </div>
  );
};
