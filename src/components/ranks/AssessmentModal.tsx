import React, { useState } from 'react';
import { useUserStore } from '../../state/useUserStore';
import { useHabitStore } from '../../state/useHabitStore';
import { useUIStore } from '../../state/useUIStore';
import { AwakeningAssessment, AssessmentOutcome, AssessmentResultView } from '../onboarding/AwakeningAssessment';
import { SystemWindow, Switch } from '../ui/kit';
import { buildStarterMissions } from '../../core/missionGenerator';
import { canRetakeAssessment } from '../../core/assessment';

/**
 * Avaliação de Despertar para quem já joga: aparece uma vez (até ser feita)
 * e pode ser refeita nos primeiros dias. Refazer mantém XP, Ouro, desafios e histórico.
 */
export const AssessmentModal: React.FC = () => {
  const profile = useUserStore((s) => s.profile);
  const saveAssessment = useUserStore((s) => s.saveAssessment);
  const setQuestSpec = useUserStore((s) => s.setQuestSpec);
  const windowState = useUIStore((s) => s.assessmentWindow);
  const setWindow = useUIStore((s) => s.setAssessmentWindow);
  const [done, setDone] = useState<AssessmentOutcome | null>(null);
  // Quem já tem hábitos não ganha as missões iniciais sem pedir
  const hasMissions = useHabitStore((s) => s.missions.length > 0);
  const [starterChoice, setAddStarters] = useState<boolean | null>(null);
  const addStarters = starterChoice ?? !hasMissions;

  const needsFirst = profile.hasCompletedOnboarding && !profile.assessment;
  const open = windowState === 'open' || (needsFirst && windowState === 'closed');
  if (!open) return null;
  const retaking = Boolean(profile.assessment);
  if (retaking && !canRetakeAssessment(profile.assessment) && !done) return null;

  const close = () => {
    setDone(null);
    setWindow(profile.assessment ? 'closed' : 'dismissed');
  };

  const confirm = () => {
    if (!done) return;
    saveAssessment({ answers: done.answers, body: done.body, result: done.result });
    if (done.gender !== profile.gender) useUserStore.getState().updateProfile({ gender: done.gender });
    if (addStarters && !retaking) {
      const starters = buildStarterMissions(done.result.ranks);
      const ids = useHabitStore.getState().addMissionsToChallenge(
        starters.map((s) => ({
          title: s.mission.title,
          description: s.mission.description,
          pillarId: s.mission.pillarId,
          rank: s.mission.rank,
          xpReward: s.mission.xpReward,
          ryoReward: s.mission.ryoReward,
          timeOfDay: s.mission.timeOfDay,
          isCustom: true,
        })),
        null
      );
      ids.forEach((id, i) => setQuestSpec(id, starters[i].spec));
    }
    setDone(null);
    setWindow('closed');
  };

  return (
    <div className="modal-overlay z-[112] animate-in fade-in">
      <div role="dialog" aria-modal="true" aria-label="Avaliação de Despertar" className="w-full max-w-lg max-h-[92vh] overflow-y-auto">
        <SystemWindow tone="gold" title={retaking ? 'Refazer avaliação' : 'Avaliação de Despertar'} animate bodyClassName="px-5 pb-5 pt-4">
          {!done ? (
            <>
              <p className="text-xs text-ink2 mb-4 leading-relaxed">
                {retaking
                  ? 'Os ranks de partida serão recalculados. XP, Ouro, desafios e histórico continuam. Os Pontos de Rank voltam a contar do zero.'
                  : 'O Sistema mudou: agora cada atributo tem o seu rank, e ele limita as missões que você pode pegar. Responda com sinceridade. Seu XP, Ouro, desafios e histórico continuam.'}
              </p>
              <AwakeningAssessment
                askGender
                initialGender={profile.gender}
                initial={profile.assessment ? { answers: profile.assessment.answers, body: profile.assessment.body } : undefined}
                onComplete={setDone}
                onCancel={close}
                finishLabel="Ver meus ranks"
              />
            </>
          ) : (
            <div className="space-y-4">
              <AssessmentResultView result={done.result} />
              {!retaking && (
                <div className="flex items-center justify-between gap-3 p-3 rounded-xl border border-line">
                  <span className="text-xs text-ink2">Adicionar as 5 missões iniciais do catálogo como hábitos avulsos</span>
                  <Switch checked={addStarters} onChange={setAddStarters} label="Adicionar as missões iniciais" />
                </div>
              )}
              <div className="flex items-center justify-between gap-3 pt-2 border-t border-line">
                <button type="button" onClick={() => setDone(null)} className="text-xs text-ink3 hover:text-ink">
                  Revisar respostas
                </button>
                <button type="button" onClick={confirm} className="btn btn-gold">
                  Despertar
                </button>
              </div>
            </div>
          )}
        </SystemWindow>
      </div>
    </div>
  );
};
