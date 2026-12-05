import React, { useEffect, useState } from 'react';
import { useChallengeStore } from '../../../state/useChallengeStore';
import { BoardMilestone, BoardRow, BoardSection, BoardStage, UserChallenge } from '../../../core/types';
import { goalPctOf, newBoardId, sectionCells, sectionEnded } from '../../../core/board';
import { addDaysToDateString, formatDateBR, getTodayString } from '../../../core/dateUtils';
import { BoardFile } from '../../../core/boardTransfer';
import { BoardImportPanel } from './BoardTransfer';
import { PillarId } from '../../../theme/types';
import { Menu, pillarColor } from '../../ui/kit';
import { sectionColor } from './BoardChallengeView';
import { ArrowDown, ArrowUp, CalendarDays, CalendarRange, Columns3, Flag, List, Plus, StopCircle, Trash2, X } from 'lucide-react';
import { SystemFrame } from '../../ui/SystemFrame';

/** Linha presa a outros dias (tarefa do dia de uma fase): fica fora do editor e volta ao salvar. */
const rowOfOtherDay = (row: BoardRow, today: string) =>
  Boolean(row.activeFrom && row.activeUntil && row.activeFrom === row.activeUntil && row.activeFrom !== today);
/** Seção com tarefas do dia (todas as linhas valem um dia só). */
const isDailySection = (section: BoardSection) =>
  section.rows.length > 0 && section.rows.every((r) => r.activeFrom && r.activeFrom === r.activeUntil);

const WEEKDAYS = ['D', 'S', 'T', 'Q', 'Q', 'S', 'S'];
const WEEKDAY_NAMES = ['Dom', 'Seg', 'Ter', 'Qua', 'Qui', 'Sex', 'Sáb'];

const PILLARS: { id: PillarId; label: string }[] = [
  { id: 'genjutsu', label: 'Foco' },
  { id: 'ninjutsu', label: 'Mente' },
  { id: 'chakra', label: 'Disciplina' },
  { id: 'espirito', label: 'Confiança' },
  { id: 'taijutsu', label: 'Corpo' },
];

const toHex = (color: string | undefined, fallback = '#8b5cf6') => (color && /^#[0-9a-f]{6}$/i.test(color) ? color : fallback);

function move<T>(list: T[], index: number, dir: -1 | 1): T[] {
  const target = index + dir;
  if (target < 0 || target >= list.length) return list;
  const next = [...list];
  [next[index], next[target]] = [next[target], next[index]];
  return next;
}

const weekdaysLabel = (row: BoardRow) =>
  !row.weekdays || row.weekdays.length === 0 || row.weekdays.length === 7
    ? 'Todo dia'
    : row.weekdays.map((d) => WEEKDAY_NAMES[d]).join(', ');

interface BoardEditorModalProps {
  isOpen: boolean;
  onClose: () => void;
  challenge: UserChallenge;
}

/** Editor do quadro: seções, linhas, colunas, tarefas extras, dias da semana, meta do dia e datas marcantes. */
export const BoardEditorModal: React.FC<BoardEditorModalProps> = ({ isOpen, onClose, challenge }) => {
  const updateBoard = useChallengeStore((s) => s.updateBoard);
  const [sections, setSections] = useState<BoardSection[]>([]);
  const [goal, setGoal] = useState(80);
  const [milestones, setMilestones] = useState<BoardMilestone[]>([]);
  const [openWeekdays, setOpenWeekdays] = useState<string | null>(null);
  const [openPeriod, setOpenPeriod] = useState<string | null>(null);
  const [stages, setStages] = useState<BoardStage[]>([]);
  const [importNote, setImportNote] = useState<string | null>(null);

  useEffect(() => {
    if (!isOpen) return;
    // Seções de fases já encerradas não aparecem para edição (ficam como estão, só no histórico)
    // Tarefas presas a outros dias também ficam de fora: o editor mostra só as de hoje
    const today = getTodayString();
    setSections(
      JSON.parse(JSON.stringify((challenge.sections || []).filter((s) => !sectionEnded(s, today)))).map((s: BoardSection) => ({
        ...s,
        rows: s.rows.filter((r) => !rowOfOtherDay(r, today)),
      }))
    );
    setGoal(goalPctOf(challenge));
    setMilestones(JSON.parse(JSON.stringify(challenge.milestones || [])));
    setStages(JSON.parse(JSON.stringify(challenge.stages || [])));
    setOpenWeekdays(null);
    setOpenPeriod(null);
    setImportNote(null);
  }, [isOpen, challenge]);

  if (!isOpen) return null;

  const patchSection = (id: string, patch: Partial<BoardSection>) =>
    setSections((list) => list.map((s) => (s.id === id ? { ...s, ...patch } : s)));
  const patchRow = (sectionId: string, rowId: string, patch: Partial<BoardRow>) =>
    setSections((list) =>
      list.map((s) => (s.id === sectionId ? { ...s, rows: s.rows.map((r) => (r.id === rowId ? { ...r, ...patch } : r)) } : s))
    );

  const addSection = (kind: BoardSection['kind']) => {
    const id = newBoardId('s');
    const section: BoardSection =
      kind === 'matrix'
        ? {
            id,
            title: 'Nova tabela',
            kind,
            pillarId: 'genjutsu',
            rows: [{ id: newBoardId('r'), label: 'Linha 1' }],
            columns: [
              { id: newBoardId('c'), label: 'Coluna 1' },
              { id: newBoardId('c'), label: 'Coluna 2' },
            ],
          }
        : { id, title: 'Nova lista', kind, pillarId: 'genjutsu', rows: [{ id: newBoardId('r'), label: 'Nova tarefa' }] };
    setSections((list) => [...list, section]);
  };

  const today = getTodayString();
  const yesterday = addDaysToDateString(today, -1);
  /** A seção já valeu em dias passados (remover mudaria o histórico). */
  const hasHistory = (section: BoardSection) => challenge.startDate < today && (!section.activeFrom || section.activeFrom < today);

  const removeSection = (section: BoardSection) => {
    const msg = hasHistory(section)
      ? `Remover "${section.title}" também tira as tarefas dela dos dias passados (a adesão muda). Para trocar de fase sem mexer no histórico, use "Encerrar seção". Remover mesmo assim?`
      : `Remover a seção "${section.title}" do quadro?`;
    if (window.confirm(msg)) setSections((list) => list.filter((s) => s.id !== section.id));
  };

  /** Encerra a seção: some do dia seguinte ao último dia, e o histórico fica. */
  const endSection = (section: BoardSection, lastDay: string) => patchSection(section.id, { activeUntil: lastDay });

  const addStage = () => {
    const last = [...stages].sort((a, b) => a.from.localeCompare(b.from)).pop();
    // Começa hoje; se a última fase também começou hoje (ou depois), começa no dia seguinte a ela
    const from = last && last.from >= today ? addDaysToDateString(last.from, 1) : today;
    setStages((list) => [
      // A fase anterior termina na véspera da nova
      ...list.map((s) => (s === last && !s.until ? { ...s, until: addDaysToDateString(from, -1) } : s)),
      { id: newBoardId('f'), label: `Fase ${list.length + 1}`, from },
    ]);
  };

  /** Usa um quadro colado: as seções que ficaram de fora são encerradas ontem (o histórico fica). */
  const applyImport = (file: BoardFile) => {
    const incoming = new Set(file.sections.map((s) => s.id));
    const kept = sections
      .filter((s) => !incoming.has(s.id) && hasHistory(s))
      .map((s) => ({ ...s, activeUntil: s.activeUntil && s.activeUntil < yesterday ? s.activeUntil : yesterday }));
    setSections([...kept, ...JSON.parse(JSON.stringify(file.sections))]);
    setGoal(file.dailyGoalPct);
    if (file.stages) setStages(JSON.parse(JSON.stringify(file.stages)));
    if (file.milestones) setMilestones(file.milestones.map((m) => ({ ...m, id: newBoardId('m') })));
    setImportNote(
      `Estrutura de "${file.title}" carregada${kept.length ? `; ${kept.length} seção(ões) antiga(s) encerrada(s) ontem para manter o histórico` : ''}. Confira e toque em Salvar quadro.`
    );
  };

  // Tarefas obrigatórias de hoje (respeita dias da semana e o período de cada fase)
  const requiredPerDay = sections.reduce((acc, s) => acc + sectionCells(s, getTodayString()).filter((c) => !c.optional).length, 0);

  const handleSave = () => {
    const today = getTodayString();
    const ended = (challenge.sections || []).filter((s) => sectionEnded(s, today));
    const otherDays = new Map((challenge.sections || []).map((s) => [s.id, s.rows.filter((r) => rowOfOtherDay(r, today))]));
    const merged = sections.map((s) => ({ ...s, rows: [...s.rows, ...(otherDays.get(s.id) || [])] }));
    const cleanStages = stages
      .filter((s) => s.label.trim() && s.from)
      .map((s) => ({ ...s, label: s.label.trim(), ...(s.until && s.until >= s.from ? {} : { until: undefined }) }))
      .map(({ until, note, ...rest }) => ({ ...rest, ...(until ? { until } : {}), ...(note?.trim() ? { note: note.trim() } : {}) }))
      .sort((a, b) => a.from.localeCompare(b.from));
    // Seções encerradas agora entram junto com as já encerradas (sem duplicar)
    const editedIds = new Set(merged.map((s) => s.id));
    updateBoard(challenge.id, {
      sections: [...ended.filter((s) => !editedIds.has(s.id)), ...merged],
      dailyGoalPct: goal,
      milestones,
      stages: cleanStages,
    });
    onClose();
  };

  return (
    <div className="modal-overlay z-[95] animate-in fade-in" onClick={onClose}>
      <div
        role="dialog"
        aria-modal="true"
        aria-label="Editar quadro"
        onClick={(e) => e.stopPropagation()}
        className="sys-window sys-blue modal-panel w-full max-w-2xl flex flex-col animate-in slide-in-from-bottom"
      >
<div className="sys-bg" aria-hidden="true" />
<SystemFrame />

        <div className="px-5 pt-5 pb-4 border-b border-line flex items-start justify-between gap-2">
          <div className="min-w-0">
            <div className="t-label">Personalizar</div>
            <h2 className="t-title text-[26px] text-ink mt-2.5">Editar quadro</h2>
          </div>
          <button type="button" onClick={onClose} className="icon-btn -mr-2 -mt-1.5" aria-label="Fechar">
            <X className="w-5 h-5" />
          </button>
        </div>

        <div className="overflow-y-auto overscroll-contain px-5 py-5 space-y-6">
          {/* Meta do dia */}
          <div className="card p-4">
            <div className="flex items-center justify-between gap-3">
              <div>
                <div className="text-[15px] font-semibold text-ink">Meta do dia</div>
                <p className="text-[13px] text-ink2 mt-0.5">
                  {Math.ceil((requiredPerDay * goal) / 100)} de {requiredPerDay} tarefas obrigatórias para o dia contar.
                </p>
              </div>
              <span className="t-num text-[26px] text-ink shrink-0">{goal}%</span>
            </div>
            <input
              type="range"
              min={10}
              max={100}
              step={5}
              value={goal}
              onChange={(e) => setGoal(Number(e.target.value))}
              className="w-full mt-3 accent-[rgb(var(--accent))]"
              aria-label="Meta do dia em porcentagem"
            />
          </div>

          {/* Seções */}
          {sections.map((section, sIdx) => {
            const color = sectionColor(section);
            return (
              <div key={section.id} className="card p-4 space-y-3">
                <div className="flex items-center gap-2">
                  <input
                    type="color"
                    value={toHex(section.color, '#8b5cf6')}
                    onChange={(e) => patchSection(section.id, { color: e.target.value })}
                    className="w-8 h-8 rounded-lg bg-transparent border border-line cursor-pointer shrink-0"
                    aria-label="Cor da seção"
                    style={{ outline: section.color ? undefined : `2px solid ${color}` }}
                  />
                  <input
                    type="text"
                    value={section.title}
                    onChange={(e) => patchSection(section.id, { title: e.target.value })}
                    className="field !min-h-[2.25rem] !text-[15px] font-semibold"
                    aria-label="Nome da seção"
                  />
                  <Menu
                    label={`Opções de ${section.title}`}
                    items={[
                      { label: 'Subir seção', icon: ArrowUp, onSelect: () => setSections((l) => move(l, sIdx, -1)), hidden: sIdx === 0 },
                      { label: 'Descer seção', icon: ArrowDown, onSelect: () => setSections((l) => move(l, sIdx, 1)), hidden: sIdx === sections.length - 1 },
                      { label: 'Período da seção', icon: CalendarRange, onSelect: () => setOpenPeriod(openPeriod === section.id ? null : section.id) },
                      { label: 'Encerrar seção (último dia: hoje)', icon: StopCircle, onSelect: () => endSection(section, today) },
                      { label: 'Encerrar seção (último dia: ontem)', icon: StopCircle, onSelect: () => endSection(section, yesterday), hidden: !hasHistory(section) },
                      { label: 'Remover seção', icon: Trash2, onSelect: () => removeSection(section), danger: true },
                    ]}
                  />
                </div>

                <div className="flex items-center gap-2 flex-wrap">
                  <span className="chip">
                    {section.kind === 'matrix' ? <Columns3 className="w-3.5 h-3.5" /> : <List className="w-3.5 h-3.5" />}
                    {section.kind === 'matrix' ? 'Tabela' : 'Lista'}
                  </span>
                  <select
                    value={section.pillarId || 'genjutsu'}
                    onChange={(e) => patchSection(section.id, { pillarId: e.target.value as PillarId })}
                    className="chip bg-transparent pr-2 cursor-pointer"
                    aria-label="Atributo que recebe o XP"
                  >
                    {PILLARS.map((p) => (
                      <option key={p.id} value={p.id}>
                        XP em {p.label}
                      </option>
                    ))}
                  </select>
                  {section.color && (
                    <button type="button" className="chip" onClick={() => patchSection(section.id, { color: undefined })}>
                      <i className="w-2.5 h-2.5 rounded-full" style={{ background: pillarColor(section.pillarId) }} /> Cor do atributo
                    </button>
                  )}
                  {(section.activeFrom || section.activeUntil) && (
                    <button type="button" className="chip" onClick={() => setOpenPeriod(openPeriod === section.id ? null : section.id)}>
                      <CalendarRange className="w-3.5 h-3.5" />
                      {section.activeFrom ? `de ${formatDateBR(section.activeFrom)}` : 'desde o início'}
                      {section.activeUntil ? ` até ${formatDateBR(section.activeUntil)}` : ''}
                    </button>
                  )}
                </div>

                {openPeriod === section.id && (
                  <PeriodFields
                    from={section.activeFrom}
                    until={section.activeUntil}
                    onChange={(p) => patchSection(section.id, { activeFrom: p.from, activeUntil: p.until })}
                    note="Fora do período a seção some do dia e não entra na meta. Os dias passados continuam como estavam."
                  />
                )}

                {/* Colunas (tabela) */}
                {section.kind === 'matrix' && (
                  <div>
                    <div className="t-label mb-2">Colunas</div>
                    <div className="flex flex-wrap gap-1.5">
                      {(section.columns || []).map((col, cIdx) => (
                        <span key={col.id} className="inline-flex items-center rounded-lg bg-surface2 pl-2 pr-0.5">
                          <input
                            type="text"
                            value={col.label}
                            onChange={(e) =>
                              patchSection(section.id, {
                                columns: (section.columns || []).map((c) => (c.id === col.id ? { ...c, label: e.target.value } : c)),
                              })
                            }
                            className="bg-transparent text-[13px] text-ink w-20 h-8 focus:outline-none"
                            aria-label={`Coluna ${cIdx + 1}`}
                          />
                          <button
                            type="button"
                            onClick={() => patchSection(section.id, { columns: (section.columns || []).filter((c) => c.id !== col.id) })}
                            className="w-7 h-7 flex items-center justify-center text-ink3 hover:text-accent"
                            aria-label={`Remover coluna ${col.label}`}
                          >
                            <X className="w-3.5 h-3.5" />
                          </button>
                        </span>
                      ))}
                      <button
                        type="button"
                        onClick={() =>
                          patchSection(section.id, {
                            columns: [...(section.columns || []), { id: newBoardId('c'), label: 'Nova' }],
                          })
                        }
                        className="chip h-8"
                      >
                        <Plus className="w-3.5 h-3.5" /> Coluna
                      </button>
                    </div>
                  </div>
                )}

                {/* Linhas */}
                <div>
                  <div className="t-label mb-1">{section.kind === 'matrix' ? 'Linhas' : 'Tarefas'}</div>
                  <ul className="divide-y divide-line">
                    {section.rows.map((row, rIdx) => {
                      const wdOpen = openWeekdays === `${section.id}/${row.id}`;
                      return (
                        <li key={row.id} className="py-2">
                          <div className="flex items-center gap-1.5">
                            <input
                              type="text"
                              value={row.label}
                              onChange={(e) => patchRow(section.id, row.id, { label: e.target.value })}
                              className="flex-1 min-w-0 bg-transparent text-[14px] text-ink h-9 focus:outline-none border-b border-transparent focus:border-ink3"
                              aria-label="Nome da linha"
                            />
                            <button
                              type="button"
                              onClick={() => patchRow(section.id, row.id, { optional: !row.optional })}
                              className={`chip !h-7 !px-2 ${row.optional ? 'chip-on' : ''}`}
                              aria-pressed={Boolean(row.optional)}
                              title="Tarefa extra: dá XP, mas não entra na meta do dia"
                            >
                              Extra
                            </button>
                            {(row.activeFrom || row.activeUntil) && (
                              <button
                                type="button"
                                onClick={() => setOpenPeriod(openPeriod === `${section.id}/${row.id}` ? null : `${section.id}/${row.id}`)}
                                className="chip !h-7 !px-2 !text-[11px]"
                                title="Período da tarefa"
                              >
                                {row.activeFrom === row.activeUntil && row.activeFrom ? formatDateBR(row.activeFrom).slice(0, 5) : `até ${row.activeUntil ? formatDateBR(row.activeUntil).slice(0, 5) : '…'}`}
                              </button>
                            )}
                            <button
                              type="button"
                              onClick={() => setOpenWeekdays(wdOpen ? null : `${section.id}/${row.id}`)}
                              className={`icon-btn !w-8 !h-8 ${row.weekdays?.length ? '!text-accent' : ''}`}
                              aria-label={`Dias da semana: ${weekdaysLabel(row)}`}
                              title={weekdaysLabel(row)}
                            >
                              <CalendarDays className="w-4 h-4" />
                            </button>
                            <Menu
                              label={`Opções de ${row.label}`}
                              items={[
                                {
                                  label: 'Subir',
                                  icon: ArrowUp,
                                  onSelect: () => patchSection(section.id, { rows: move(section.rows, rIdx, -1) }),
                                  hidden: rIdx === 0,
                                },
                                {
                                  label: 'Descer',
                                  icon: ArrowDown,
                                  onSelect: () => patchSection(section.id, { rows: move(section.rows, rIdx, 1) }),
                                  hidden: rIdx === section.rows.length - 1,
                                },
                                {
                                  label: 'Valer por um período',
                                  icon: CalendarRange,
                                  onSelect: () => {
                                    if (!row.activeFrom && !row.activeUntil) patchRow(section.id, row.id, { activeFrom: today, activeUntil: addDaysToDateString(today, 6) });
                                    setOpenPeriod(`${section.id}/${row.id}`);
                                  },
                                },
                                {
                                  label: 'Valer só hoje',
                                  icon: Flag,
                                  onSelect: () => patchRow(section.id, row.id, { activeFrom: today, activeUntil: today }),
                                },
                                {
                                  label: 'Remover',
                                  icon: Trash2,
                                  danger: true,
                                  onSelect: () => patchSection(section.id, { rows: section.rows.filter((r) => r.id !== row.id) }),
                                },
                              ]}
                            />
                          </div>
                          {openPeriod === `${section.id}/${row.id}` && (
                            <PeriodFields
                              from={row.activeFrom}
                              until={row.activeUntil}
                              onChange={(p) => patchRow(section.id, row.id, { activeFrom: p.from, activeUntil: p.until })}
                              note="A tarefa só aparece (e só conta na meta) entre estas datas."
                            />
                          )}
                          {wdOpen && (
                            <div className="flex items-center gap-1 mt-1.5 animate-in fade-in">
                              {WEEKDAYS.map((label, d) => {
                                const on = (row.weekdays || []).includes(d);
                                return (
                                  <button
                                    key={d}
                                    type="button"
                                    onClick={() =>
                                      patchRow(section.id, row.id, {
                                        weekdays: on ? (row.weekdays || []).filter((x) => x !== d) : [...(row.weekdays || []), d].sort(),
                                      })
                                    }
                                    className={`w-8 h-8 rounded-full text-[12px] font-semibold border ${on ? 'bg-ink border-ink text-bg' : 'border-line text-ink2'}`}
                                    aria-pressed={on}
                                    aria-label={WEEKDAY_NAMES[d]}
                                  >
                                    {label}
                                  </button>
                                );
                              })}
                              <span className="text-[12px] text-ink3 ml-1.5">{weekdaysLabel(row)}</span>
                            </div>
                          )}
                        </li>
                      );
                    })}
                  </ul>
                  <button
                    type="button"
                    onClick={() =>
                      patchSection(section.id, {
                        rows: [
                          ...section.rows,
                          {
                            id: newBoardId('r'),
                            label: section.kind === 'matrix' ? `Linha ${section.rows.length + 1}` : 'Nova tarefa',
                            // numa seção de tarefas do dia, a tarefa nova vale só para hoje
                            ...(isDailySection(section) ? { activeFrom: getTodayString(), activeUntil: getTodayString() } : {}),
                          },
                        ],
                      })
                    }
                    className="btn btn-ghost btn-sm mt-2"
                  >
                    <Plus className="w-4 h-4" /> {section.kind === 'matrix' ? 'Linha' : 'Tarefa'}
                  </button>
                </div>
              </div>
            );
          })}

          <div className="grid grid-cols-2 gap-2">
            <button type="button" onClick={() => addSection('list')} className="btn btn-ghost">
              <List className="w-4 h-4" /> Nova lista
            </button>
            <button type="button" onClick={() => addSection('matrix')} className="btn btn-ghost">
              <Columns3 className="w-4 h-4" /> Nova tabela
            </button>
          </div>

          {/* Fases */}
          <div className="card p-4">
            <div className="text-[15px] font-semibold text-ink">Fases</div>
            <p className="text-[13px] text-ink2 mt-0.5">Nome, início e fim de cada fase (ex.: Fase 1, Reestruturação, Fase 2). Aparecem no resumo do quadro.</p>
            <ul className="mt-3 space-y-3">
              {stages.map((st) => (
                <li key={st.id} className="space-y-1.5 border-l-2 border-accent/40 pl-3">
                  <div className="flex items-center gap-2">
                    <input
                      type="text"
                      value={st.label}
                      onChange={(e) => setStages((l) => l.map((x) => (x.id === st.id ? { ...x, label: e.target.value } : x)))}
                      className="field !min-h-[2.25rem] text-[14px] font-semibold"
                      aria-label="Nome da fase"
                    />
                    <button
                      type="button"
                      onClick={() => setStages((l) => l.filter((x) => x.id !== st.id))}
                      className="icon-btn !w-9 !h-9 shrink-0"
                      aria-label={`Remover ${st.label}`}
                    >
                      <Trash2 className="w-4 h-4" />
                    </button>
                  </div>
                  <div className="flex items-center gap-2 text-[12px] text-ink2 flex-wrap">
                    <span>De</span>
                    <input
                      type="date"
                      value={st.from}
                      onChange={(e) => setStages((l) => l.map((x) => (x.id === st.id ? { ...x, from: e.target.value } : x)))}
                      className="field !min-h-[2rem] !w-auto !px-2 text-[13px]"
                      aria-label="Início da fase"
                    />
                    <span>até</span>
                    <input
                      type="date"
                      value={st.until || ''}
                      onChange={(e) => setStages((l) => l.map((x) => (x.id === st.id ? { ...x, until: e.target.value || undefined } : x)))}
                      className="field !min-h-[2rem] !w-auto !px-2 text-[13px]"
                      aria-label="Fim da fase (vazio = até o fim)"
                    />
                  </div>
                  <input
                    type="text"
                    value={st.note || ''}
                    placeholder="Nota (opcional): o que a fase pede"
                    onChange={(e) => setStages((l) => l.map((x) => (x.id === st.id ? { ...x, note: e.target.value } : x)))}
                    className="field !min-h-[2rem] text-[13px]"
                    aria-label="Nota da fase"
                  />
                </li>
              ))}
            </ul>
            <button type="button" onClick={addStage} className="btn btn-ghost btn-sm mt-3">
              <Plus className="w-4 h-4" /> Nova fase
            </button>
          </div>

          {/* Importar estrutura */}
          <details className="card p-4">
            <summary className="text-[15px] font-semibold text-ink cursor-pointer">Importar estrutura (texto do quadro)</summary>
            <div className="mt-3">
              {importNote ? (
                <p className="text-[13px] text-ok">{importNote}</p>
              ) : (
                <BoardImportPanel
                  hint="Troca seções, fases, meta e datas por um quadro colado (exportado ou escrito pelo Claude). Seções com o mesmo id mantêm as marcações; as que saírem são encerradas ontem."
                  actionLabel="Usar esta estrutura"
                  onImport={applyImport}
                />
              )}
            </div>
          </details>

          {/* Datas marcantes */}
          <div className="card p-4">
            <div className="text-[15px] font-semibold text-ink">Datas marcantes</div>
            <p className="text-[13px] text-ink2 mt-0.5">Aparecem no resumo (contagem regressiva) e no mapa.</p>
            <ul className="mt-3 space-y-2">
              {milestones.map((m) => (
                <li key={m.id} className="flex items-center gap-2">
                  <input
                    type="date"
                    value={m.date}
                    onChange={(e) => setMilestones((l) => l.map((x) => (x.id === m.id ? { ...x, date: e.target.value } : x)))}
                    className="field !min-h-[2.25rem] !w-auto !px-2 text-[13px]"
                    aria-label="Data"
                  />
                  <input
                    type="text"
                    value={m.label}
                    onChange={(e) => setMilestones((l) => l.map((x) => (x.id === m.id ? { ...x, label: e.target.value } : x)))}
                    className="field !min-h-[2.25rem] text-[14px]"
                    aria-label="Nome da data"
                  />
                  <button
                    type="button"
                    onClick={() => setMilestones((l) => l.filter((x) => x.id !== m.id))}
                    className="icon-btn !w-9 !h-9 shrink-0"
                    aria-label={`Remover ${m.label}`}
                  >
                    <Trash2 className="w-4 h-4" />
                  </button>
                </li>
              ))}
            </ul>
            <button
              type="button"
              onClick={() => setMilestones((l) => [...l, { id: newBoardId('m'), date: challenge.startDate, label: 'Nova data' }])}
              className="btn btn-ghost btn-sm mt-3"
            >
              <Plus className="w-4 h-4" /> Data
            </button>
          </div>
        </div>

        <div className="px-5 py-3 border-t border-line flex items-center justify-end gap-2" style={{ paddingBottom: 'max(var(--safe-bottom), 0.75rem)' }}>
          <button type="button" onClick={onClose} className="btn btn-ghost btn-sm">
            Cancelar
          </button>
          <button type="button" onClick={handleSave} className="btn btn-solid btn-sm">
            Salvar quadro
          </button>
        </div>
      </div>
    </div>
  );
};

/** Datas de início e fim (vazias = sem limite) de uma seção ou tarefa. */
const PeriodFields: React.FC<{
  from?: string;
  until?: string;
  onChange: (p: { from?: string; until?: string }) => void;
  note: string;
}> = ({ from, until, onChange, note }) => (
  <div className="mt-1.5 mb-1 rounded-lg bg-surface2 p-2.5 space-y-1.5 animate-in fade-in">
    <div className="flex items-center gap-2 text-[12px] text-ink2 flex-wrap">
      <span>De</span>
      <input
        type="date"
        value={from || ''}
        onChange={(e) => onChange({ from: e.target.value || undefined, until })}
        className="field !min-h-[2rem] !w-auto !px-2 text-[13px]"
        aria-label="Começa em"
      />
      <span>até</span>
      <input
        type="date"
        value={until || ''}
        onChange={(e) => onChange({ from, until: e.target.value || undefined })}
        className="field !min-h-[2rem] !w-auto !px-2 text-[13px]"
        aria-label="Termina em"
      />
      {(from || until) && (
        <button type="button" onClick={() => onChange({ from: undefined, until: undefined })} className="text-ink3 hover:text-ink underline">
          sem limite
        </button>
      )}
    </div>
    <p className="text-[11.5px] text-ink3">{note}</p>
  </div>
);
