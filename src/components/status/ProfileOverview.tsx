import React, { useState } from 'react';
import { useUserStore } from '../../state/useUserStore';
import { useHabitStore } from '../../state/useHabitStore';
import { useChallengeViews, useTodayXp } from '../../state/challengeSelectors';
import { addDaysToDateString, getTodayString, parseDate } from '../../core/dateUtils';
import { SectionHeader, Stat } from '../ui/kit';
import { AchievementsSection } from './Achievements';
import { MissionAccessPanel, SkillsPanel, StatusPanel } from './HunterPanels';
import { BeforeAfterSection } from './BeforeAfter';
import { WeekSummaryCard } from './WeekSummary';

interface ProfileOverviewProps {
  onEditProfile: () => void;
  onOpenInventory: () => void;
}

const CHART_DAYS = 14;
const HEATMAP_WEEKS = 18;

interface DayPoint {
  date: string;
  xp: number;
  met: boolean;
  isToday: boolean;
}

const formatDay = (date: string) =>
  parseDate(date).toLocaleDateString('pt-BR', { weekday: 'short', day: 'numeric', month: 'short' }).replace(/\./g, '');

/** XP por dia nos últimos 14 dias. Uma série só; o tom indica se a meta do dia foi atingida. */
const XpChart: React.FC<{ points: DayPoint[] }> = ({ points }) => {
  const [selected, setSelected] = useState<number | null>(null);
  const max = Math.max(1, ...points.map((p) => p.xp));
  const metCount = points.filter((p) => p.met).length;
  const average = Math.round(points.reduce((acc, p) => acc + p.xp, 0) / points.length);
  const focus = selected !== null ? points[selected] : null;

  return (
    <div className="card p-5">
      <div className="flex items-end justify-between gap-4">
        <div>
          <div className="t-num text-[30px] text-ink">
            {focus ? focus.xp : average}
            <span className="text-sm font-semibold text-ink3 ml-1.5 font-wide">XP</span>
          </div>
          <div className="text-[13px] text-ink2 mt-2">
            {focus ? `${formatDay(focus.date)} · ${focus.met ? 'meta cumprida' : 'abaixo da meta'}` : 'média por dia'}
          </div>
        </div>
        <div className="text-right">
          <div className="t-num text-lg text-ink">
            {metCount}
            <span className="text-ink3">/{points.length}</span>
          </div>
          <div className="text-[13px] text-ink2 mt-1.5">dias cumpridos</div>
        </div>
      </div>

      <div
        className="flex items-end gap-[3px] h-28 mt-5 border-b border-line"
        role="img"
        aria-label={`XP por dia nos últimos ${points.length} dias. Média de ${average} XP; ${metCount} dias com a meta cumprida.`}
        onMouseLeave={() => setSelected(null)}
      >
        {points.map((p, i) => (
          <button
            key={p.date}
            type="button"
            tabIndex={-1}
            onMouseEnter={() => setSelected(i)}
            onFocus={() => setSelected(i)}
            onClick={() => setSelected((s) => (s === i ? null : i))}
            title={`${formatDay(p.date)}: ${p.xp} XP`}
            className="flex-1 h-full flex items-end"
          >
            <span
              className={`block w-full rounded-t-[4px] transition-opacity ${p.met ? 'bg-accent shadow-[0_0_8px_rgb(var(--accent)/calc(0.7*var(--glow)))]' : 'bg-ink3'} ${
                selected !== null && selected !== i ? 'opacity-40' : p.met ? 'opacity-100' : 'opacity-60'
              }`}
              style={{ height: p.xp > 0 ? `${Math.max(4, (p.xp / max) * 100)}%` : '2px' }}
            />
          </button>
        ))}
      </div>
      <div className="flex justify-between mt-2 text-[11px] text-ink3 tabular">
        <span>{formatDay(points[0].date)}</span>
        <span>hoje</span>
      </div>

      <div className="flex items-center gap-4 mt-3 text-xs text-ink2">
        <span className="inline-flex items-center gap-1.5">
          <span className="w-2.5 h-2.5 rounded-[3px] bg-accent" /> Meta cumprida
        </span>
        <span className="inline-flex items-center gap-1.5">
          <span className="w-2.5 h-2.5 rounded-[3px] bg-ink3 opacity-60" /> Abaixo da meta
        </span>
      </div>
    </div>
  );
};

/** Mapa de consistência: uma coluna por semana, uma célula por dia. */
const ConsistencyMap: React.FC<{ doneDates: Set<string>; shielded: Set<string> }> = ({ doneDates, shielded }) => {
  const today = getTodayString();
  const endOfWeek = addDaysToDateString(today, 6 - parseDate(today).getDay());
  const weeks = Array.from({ length: HEATMAP_WEEKS }, (_, w) =>
    Array.from({ length: 7 }, (_, d) => addDaysToDateString(endOfWeek, -((HEATMAP_WEEKS - 1 - w) * 7 + (6 - d))))
  );
  const total = weeks.flat().filter((date) => date <= today && doneDates.has(date)).length;

  return (
    <div className="card p-5">
      <div className="flex items-baseline justify-between gap-3">
        <div className="t-num text-[30px] text-ink">
          {total}
          <span className="text-sm font-semibold text-ink3 ml-1.5 font-wide">dias</span>
        </div>
        <div className="text-[13px] text-ink2">últimas {HEATMAP_WEEKS} semanas</div>
      </div>
      <div
        className="grid gap-[3px] mt-4"
        style={{ gridTemplateColumns: `repeat(${HEATMAP_WEEKS}, minmax(0, 1fr))` }}
        role="img"
        aria-label={`${total} dias cumpridos nas últimas ${HEATMAP_WEEKS} semanas`}
      >
        {weeks.map((week, w) => (
          <div key={w} className="grid gap-[3px]">
            {week.map((date) => {
              const future = date > today;
              const done = doneDates.has(date);
              const isShielded = !done && shielded.has(date);
              return (
                <span
                  key={date}
                  title={future ? undefined : `${formatDay(date)}: ${done ? 'cumprido' : isShielded ? 'protegido por escudo' : 'não cumprido'}`}
                  className={`aspect-square rounded-[3px] ${
                    future
                      ? 'bg-transparent'
                      : done
                      ? 'bg-accent'
                      : isShielded
                      ? 'bg-surface2 ring-1 ring-inset ring-arcane/70'
                      : 'bg-surface2'
                  } ${date === today && !done ? 'ring-1 ring-inset ring-accent' : ''}`}
                />
              );
            })}
          </div>
        ))}
      </div>
    </div>
  );
};

/** Aba "Resumo" do Perfil: janela de status, habilidades, indicadores e gráficos. */
export const ProfileOverview: React.FC<ProfileOverviewProps> = ({ onEditProfile, onOpenInventory }) => {
  const { profile, getEquippedItems, unequipItem } = useUserStore();
  const eliteChallenges = useChallengeViews().open.filter((v) => v.challenge.isEliteMode && v.stats.state === 'active');
  const equipped = getEquippedItems();

  const today = getTodayString();
  const todayXp = useTodayXp();
  const dayLog = profile.dayLog || {};
  const doneDates = new Set(Object.values(dayLog).filter((d) => d.completed).map((d) => d.date));
  if (todayXp.isUnlocked) doneDates.add(today);
  const shielded = new Set(profile.shieldedDates || []);

  const points: DayPoint[] = Array.from({ length: CHART_DAYS }, (_, i) => {
    const date = addDaysToDateString(today, i - (CHART_DAYS - 1));
    const isToday = date === today;
    return {
      date,
      xp: isToday ? todayXp.currentXp : dayLog[date]?.xpEarned ?? 0,
      met: isToday ? todayXp.isUnlocked : Boolean(dayLog[date]?.completed),
      isToday,
    };
  });


  return (
    <div className="space-y-6">
      {/* Janela de status: nome, nível, classe, rank e atributos */}
      <StatusPanel profile={profile} onEditProfile={onEditProfile} />

      {/* Indicadores */}
      <div className="card grid grid-cols-2 divide-x divide-line">
        <div className="p-5 border-b border-line">
          <Stat value={profile.currentStreak} suffix="dias" label="Sequência" />
          <div className="text-xs text-ink3 mt-1.5 tabular">recorde {profile.bestStreak}</div>
        </div>
        <div className="p-5 border-b border-line">
          <Stat value={doneDates.size} suffix="dias" label="Cumpridos" />
          <div className="text-xs text-ink3 mt-1.5">desde o início</div>
        </div>
        <div className="p-5">
          <Stat value={profile.ryo || 0} label="Ouro" tone="gold" />
          <div className="text-xs text-ink3 mt-1.5">para gastar na loja</div>
        </div>
        <div className="p-5">
          <Stat
            value={profile.isHardModeEnabled ? '—' : profile.weeklyShieldsRemaining}
            suffix={profile.isHardModeEnabled ? undefined : `/${profile.weeklyShieldsMax}`}
            label="Escudo"
          />
          <div className="text-xs text-ink3 mt-1.5">
            {profile.isHardModeEnabled ? 'desligado no Modo Elite' : 'protege 1 falta na semana'}
          </div>
        </div>
      </div>

      {/* Habilidades e acesso às missões */}
      <SkillsPanel level={profile.level} />
      <MissionAccessPanel level={profile.level} />

      {/* Resumo semanal */}
      <section>
        <SectionHeader title="Semana" />
        <div className="mt-2">
          <WeekSummaryCard />
        </div>
      </section>

      {/* Antes e depois */}
      <BeforeAfterSection />

      {/* Conquistas */}
      <AchievementsSection />

      {/* XP por dia */}
      <section>
        <SectionHeader title="XP por dia" meta={`${CHART_DAYS} dias`} />
        <div className="mt-2">
          <XpChart points={points} />
        </div>
      </section>

      {/* Consistência */}
      <section>
        <SectionHeader title="Consistência" />
        <div className="mt-2">
          <ConsistencyMap doneDates={doneDates} shielded={shielded} />
        </div>
      </section>

      {/* Relíquias equipadas */}
      <section>
        <SectionHeader title="Relíquias equipadas" meta={equipped.length || undefined}>
          <button type="button" onClick={onOpenInventory} className="text-[13px] font-semibold text-ink2 hover:text-ink px-1">
            Abrir mochila
          </button>
        </SectionHeader>
        <div className="card mt-2 divide-y divide-line">
          {equipped.length === 0 ? (
            <p className="px-5 py-6 text-[13px] text-ink2 text-center">Nenhuma relíquia equipada.</p>
          ) : (
            equipped.map((item) => (
              <div key={item.id} className="flex items-center gap-3 px-4 py-3">
                <span className="text-xl shrink-0" aria-hidden="true">
                  {item.icon}
                </span>
                <div className="min-w-0 flex-1">
                  <div className="text-sm font-semibold text-ink truncate">{item.name}</div>
                  <div className="text-xs text-ink2 truncate">{item.description}</div>
                </div>
                <button type="button" onClick={() => unequipItem(item.id)} className="btn btn-ghost btn-sm shrink-0">
                  Remover
                </button>
              </div>
            ))
          )}
        </div>
      </section>

      {/* Modo Elite: agora é escolhido em cada desafio */}
      <div className="card p-5">
        <div className="text-[15px] font-semibold text-ink">Modo Elite</div>
        <p className="text-[13px] text-ink2 mt-0.5 leading-snug">
          {eliteChallenges.length > 0
            ? `Em vigor por ${eliteChallenges.map((v) => v.challenge.title).join(', ')}: +20% de XP, sem Escudo, e qualquer falta encerra o desafio.`
            : 'Escolhido em cada desafio, ao criar ou editar: +20% de XP, sem Escudo, e qualquer falta encerra o desafio.'}
        </p>
      </div>
    </div>
  );
};
