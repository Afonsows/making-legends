import React, { useMemo } from 'react';
import { useUserStore, rankStateOf } from '../../state/useUserStore';
import { useUIStore } from '../../state/useUIStore';
import { useTheme } from '../../theme/ThemeContext';
import { ATTRIBUTES, ATTRIBUTE_LABEL, RANK_RULES, hunterRankLetter, ranksOf, isNationalHunter } from '../../core/ranks';
import { canRetakeAssessment } from '../../core/assessment';
import { systemTheme } from '../../theme/system.theme';
import { Bar, RankBadge, SystemWindow, pillarColor } from '../ui/kit';

const rankColor = (letter: string) => systemTheme.missionRanks[letter as 'E']?.color;

/**
 * Ranks 2.0: o rank de cada atributo e o que falta para a Missão de Prova
 * (Pontos de Rank, desafios em semanas diferentes e constância).
 */
export const AttributeRanksPanel: React.FC = () => {
  const profile = useUserStore((s) => s.profile);
  const openAssessment = useUIStore((s) => s.setAssessmentWindow);
  const { theme } = useTheme();
  const state = useMemo(() => rankStateOf(profile), [profile]);
  const ranks = ranksOf(state);
  const hunter = hunterRankLetter(ranks);
  const hunterInfo = theme.ranks[profile.currentRankId];
  const national = isNationalHunter(ranks);

  return (
    <SystemWindow tone="gold" title="Ranks" bodyClassName="p-4 pt-3">
      <div className="flex items-center gap-3">
        <RankBadge letter={national ? 'N' : hunter} color={hunterInfo?.titleColor || rankColor(hunter)} size="lg" />
        <div className="min-w-0">
          <div className="t-label">Rank de caçador</div>
          <div className="text-[15px] font-bold text-ink mt-1 truncate">{hunterInfo?.name}</div>
          <div className="text-[12px] text-ink2 mt-0.5">
            {RANK_RULES.slots[hunter]} missões pagam por dia · meta do dia {Math.round(RANK_RULES.dayGoal[hunter] * 100)}%
          </div>
        </div>
      </div>

      {!profile.assessment && (
        <div className="mt-4 p-3 rounded-md border border-gold/50 bg-gold/5">
          <div className="text-[13px] font-bold text-gold">Avaliação de Despertar pendente</div>
          <p className="text-[12px] text-ink2 mt-1 leading-snug">Sem ela, todos os atributos ficam em E. Leva uns 3 minutos.</p>
          <button type="button" className="btn btn-gold btn-sm mt-2" onClick={() => openAssessment('open')}>
            Fazer agora
          </button>
        </div>
      )}

      <ul className="mt-4 space-y-3.5">
        {ATTRIBUTES.map((p) => {
          const a = state[p];
          const req = a.requirements;
          return (
            <li key={p} className="rounded-md border border-line p-3">
              <div className="flex items-center gap-2.5">
                <RankBadge letter={a.rank} color={rankColor(a.rank)} size="sm" />
                <span className="text-[14px] font-bold flex-1" style={{ color: pillarColor(p) }}>
                  {ATTRIBUTE_LABEL[p]}
                </span>
                {a.next ? (
                  <span className={`text-[11px] font-semibold ${a.trialReady ? 'text-gold' : 'text-ink3'}`}>
                    {a.trialReady ? 'Prova liberada' : `Rumo ao ${a.next}`}
                  </span>
                ) : (
                  <span className="text-[11px] font-semibold text-gold">Rank máximo</span>
                )}
              </div>
              {req && (
                <div className="mt-2.5 space-y-2">
                  <div>
                    <div className="flex justify-between text-[11.5px] text-ink2 tabular">
                      <span>Pontos de Rank</span>
                      <span className={req.pr.met ? 'text-ok font-semibold' : ''}>
                        {req.pr.have.toLocaleString('pt-BR')} / {req.pr.need.toLocaleString('pt-BR')}
                      </span>
                    </div>
                    <Bar value={Math.min(100, (req.pr.have / req.pr.need) * 100)} color={pillarColor(p)} className="mt-1" />
                  </div>
                  <div className="flex justify-between text-[11.5px] text-ink2 tabular">
                    <span>Desafios de rank (semanas diferentes)</span>
                    <span className={req.challenges.met ? 'text-ok font-semibold' : ''}>
                      {req.challenges.have} / {req.challenges.need}
                    </span>
                  </div>
                  {req.constancy && (
                    <div className="flex justify-between text-[11.5px] text-ink2 tabular">
                      <span>Dias cumpridos nos últimos {req.constancy.days}</span>
                      <span className={req.constancy.met ? 'text-ok font-semibold' : ''}>
                        {req.constancy.have}% / {req.constancy.need}%
                      </span>
                    </div>
                  )}
                  <div className="text-[11.5px] text-ink3 leading-snug">
                    {a.trialReady
                      ? `Conclua uma missão do catálogo de Rank ${a.next} neste atributo: ela é a Missão de Prova e não esbarra no limite semanal.`
                      : a.challengeUsedThisWeek
                        ? 'Desafio desta semana já feito. O próximo libera na segunda-feira.'
                        : `Desafio desta semana disponível: uma missão do catálogo de Rank ${a.next}.`}
                  </div>
                </div>
              )}
            </li>
          );
        })}
      </ul>

      <p className="text-[12px] text-ink2 mt-3.5 leading-snug">
        Missão do seu rank: {RANK_RULES.prOwn} PR. Abaixo: {RANK_RULES.prBelow}. Desafio um rank acima: {RANK_RULES.prChallenge} PR, +
        {RANK_RULES.challengeXpBonusPct}% de XP e +{RANK_RULES.challengeRyoBonusPct}% de Ouro. Dois ranks acima: bloqueada. Dia não cumprido custa 1/5 do
        XP e dos PR das missões que faltaram. O rank nunca cai.
      </p>
      {profile.assessment && canRetakeAssessment(profile.assessment) && (
        <button type="button" className="btn btn-ghost btn-sm w-full mt-3" onClick={() => openAssessment('open')}>
          Refazer a avaliação (até {RANK_RULES.reassessDays} dias após a primeira)
        </button>
      )}
    </SystemWindow>
  );
};
