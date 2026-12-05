import { PillarId, MissionRank, UserRankId } from '../theme/types';
import type { StoredAssessment } from './assessment';
import type { AttributeRanks, QuestSpec } from './ranks';

export type TimeOfDay = 'morning' | 'afternoon' | 'evening' | 'anytime';

export interface Mission {
  id: string;
  title: string;
  description?: string;
  pillarId: PillarId;
  rank: MissionRank;
  xpReward: number;
  ryoReward?: number;
  timeOfDay: TimeOfDay;
  isCompletedToday: boolean;
  completedDates: string[]; // YYYY-MM-DD
  isCustom: boolean;
  order: number;
  createdAt: string;
}

export interface MissionLogEntry {
  id: string;
  missionId: string;
  missionTitle: string;
  pillarId: PillarId;
  rank: MissionRank;
  xp: number;
  ryo: number;
  action: 'completed' | 'reverted' | 'synced';
  createdAt: string; // ISO
}

export interface AvatarConfig {
  silhouette: 'shadow' | 'blade' | 'sage' | 'ghost' | 'phoenix';
  outfit: 'tunic_dark' | 'armor_iron' | 'cloak_nomad' | 'wraps_monk';
  headband: 'iron_slate' | 'cloth_crimson' | 'band_gold' | 'mask_shadow';
  auraColor: 'crimson' | 'chakra' | 'jade' | 'gold' | 'violet';
  customEmoji?: string;
  /** Foto do perfil (JPEG em data URL, 256×256). Vazio = sem foto. */
  customImage?: string;
  /** Classe escolhida pelo caçador (id de HUNTER_CLASSES). Sem escolha = classe sugerida pelo atributo. */
  classChoice?: string;
  /** Instantes (ISO) das trocas de classe — limite de 2 a cada 14 dias. */
  classChanges?: string[];
  /** Trilha Atenção Plena: semana → dias (YYYY-MM-DD) com a prática feita. */
  mindfulness?: Record<string, string[]>;
  /** Links de áudio que o próprio caçador colou para cada semana da trilha. */
  mindfulnessAudio?: Record<string, string>;
  /** Aparência escolhida: cor de aura (id de cosmético; vazio = a do rank). */
  aura?: string;
  /** Moldura escolhida (id; vazio = a melhor da sequência; 'none' = sem moldura). */
  frame?: string;
  /** Título exibido sob o nome (id de conquista desbloqueada). */
  title?: string;
}

export interface NotificationSettings {
  morningTime: string;   // Ex: "07:00"
  eveningTime: string;   // Ex: "21:00"
  enabled: boolean;
  soundEnabled: boolean;
}

/**
 * Registro consolidado de um dia de treino.
 * É a fonte da verdade para sequência, presença em desafios e desbloqueio de pergaminhos.
 */
export interface DayRecord {
  date: string;        // YYYY-MM-DD
  xpEarned: number;    // XP base das missões concluídas no dia
  xpTarget: number;    // XP base total das missões do dia
  completed: boolean;  // true = atingiu a meta do dia (`goal`, 50% a 85% do XP previsto)
  closed: boolean;     // true = o dia já terminou (a meta fica congelada)
  /** ISO — preenchido quando o caçador corrige manualmente um dia passado (vence na mesclagem). */
  editedAt?: string;
  /** Meta do dia (fração do XP previsto) pelo rank de caçador daquele dia. Ausente = 50%. */
  goal?: number;
}

/**
 * Recompensa concedida por uma ação (missão, hábito, ferramenta, presença...).
 * Guardar o valor exato permite estornar sem distorções quando a ação é desfeita.
 */
export interface DamageEntry {
  bossId: string;
  amount: number;       // dano efetivamente aplicado (sem o excedente)
  defeated: boolean;    // este golpe derrotou o adversário
  isCritical: boolean;
  isWeakness: boolean;
}

export interface RewardGrant {
  key: string;
  date: string;          // YYYY-MM-DD em que a recompensa foi concedida
  label: string;
  xp: number;            // XP final aplicado (com bônus)
  ryo: number;           // Ouro final aplicado (com bônus)
  pillarId?: PillarId;
  /** Distribuição por pilar para lançamentos agregados (saldo inicial e resumos de dias antigos). */
  pillarXp?: Partial<Record<PillarId, number>>;
  damage?: DamageEntry[];
  /** Pontos de Rank por atributo (Ranks 2.0). Negativos nas penalidades. */
  pr?: Partial<Record<PillarId, number>>;
  /** Atributos em que esta conclusão foi um desafio de rank (missão um rank acima). */
  challenge?: PillarId[];
  /** Rank da missão concluída (catálogo ou limitado ao rank do atributo). */
  questRank?: MissionRank;
  /** Subida de rank de um atributo, conquistada numa Missão de Prova. */
  rankUp?: { pillarId: PillarId; to: MissionRank; provaKey?: string };
  createdAt: string;
}

export interface DailyCheckInRecord {
  dayNumber: number;          // 1 a targetDays
  date: string;               // YYYY-MM-DD
  checked: boolean;           // true = presença confirmada (meta do dia atingida)
  xpEarned: number;           // XP realizado no dia
  targetXp: number;           // XP total previsto do dia
  checkedAt?: string;         // ISO timestamp
}

export interface ProtocolChallengeCycle {
  id: string;
  cycleNumber: number;
  title?: string;
  targetDays?: number;        // Duração da jornada (21, 30, 45, 66, 90...)
  isEliteMode?: boolean;      // Modo Elite fixado no início do desafio
  startDate: string;          // YYYY-MM-DD
  endDate?: string;           // YYYY-MM-DD (data de encerramento real)
  status: 'active' | 'completed' | 'failed';
  currentDay: number;         // 1 a targetDays (0 = ainda não começou)
  daysCompleted: number;      // total de dias com presença
  checkIns: Record<number, DailyCheckInRecord>;
  failedWeek?: number;
  failedReason?: string;
  /** Quem encerrou: a regra de faltas (reavaliável) ou o próprio caçador (definitivo). */
  endedBy?: 'rule' | 'user';
  /** Dia (local) em que o desafio foi criado — esse dia nunca conta como falta. */
  createdOn?: string;
  /** Dias anteriores a esta data não contam como falta. */
  graceBefore?: string;
  totalXpEarned: number;
  createdAt: string;
  completedAt?: string;
  rewardXp?: number;          // bônus recebido ao concluir
  rewardRyo?: number;
}

/** Um registro de medida em um dia. `value: null` marca um registro removido (para mesclar aparelhos). */
export interface MeasureEntry {
  value: number | null;
  at: string; // ISO de quando foi registrado
}

/**
 * Medida pessoal acompanhada ao longo do tempo (peso, horas de tela, páginas lidas...).
 * É a base do "antes e depois".
 */
export interface Measure {
  id: string;
  label: string;
  unit: string;
  /** Qual direção é melhora: subir ou descer. */
  goal: 'up' | 'down';
  entries: Record<string, MeasureEntry>; // YYYY-MM-DD → registro
  createdAt: string;
  updatedAt: string;   // última edição de nome/unidade/direção
  deletedAt?: string;  // lápide de exclusão
}

/**
 * Vínculo de um hábito (missão) com um desafio.
 *  - `challengeId: null` = hábito avulso (fora de desafio);
 *  - `until` = último dia em que o hábito vale (hábito retirado, histórico preservado).
 * Vence na mesclagem o vínculo com `at` mais recente.
 */
export interface HabitLink {
  challengeId: string | null;
  until?: string;
  at: string;
}

export interface UserProfile {
  id: string;
  name: string;
  email?: string;
  whatsapp?: string;
  gender: 'male' | 'female';
  ryo: number; // Ouro (id interno: ryo)
  avatarConfig: AvatarConfig;
  level: number;
  totalXp: number;
  currentRankId: UserRankId;
  pillarXp: Record<PillarId, number>;
  currentProtocolDay: number;
  currentStreak: number;
  bestStreak: number;
  weeklyShieldsRemaining: number;
  weeklyShieldsMax: number;
  lastActiveDate: string; // YYYY-MM-DD
  isHardModeEnabled: boolean; // Modo Elite
  notificationSettings: NotificationSettings;
  subscriptionStatus: 'trial' | 'active' | 'free';
  hasCompletedOnboarding: boolean;
  unlockedCards: string[];
  equippedItems: string[];
  inventory: string[];
  activeChallenge?: ProtocolChallengeCycle;
  challengeHistory?: ProtocolChallengeCycle[];
  createdAt: string;

  // ── Motor de progressão v2 ──
  dayLog: Record<string, DayRecord>;           // histórico diário consolidado
  shieldedDates: string[];                     // dias protegidos pelo Escudo de Tenacidade
  grants: Record<string, RewardGrant>;         // livro-razão: XP, Ouro e nível são DERIVADOS daqui
  revoked: Record<string, string>;             // lançamentos estornados (chave → ISO), para mesclar aparelhos
  deletedMissions: Record<string, string>;     // missões excluídas (id → ISO)
  deletedCycles: Record<string, string>;       // desafios excluídos (id → ISO)
  shieldsThrough?: string;                     // último dia já avaliado para Escudo de Tenacidade
  dayWipe?: { from: string; at: string };      // dias apagados ao excluir um desafio
  resetEpoch?: string;                         // ISO do último reset completo de progresso
  purchasedItems: string[];                    // relíquias compradas na loja
  extraShieldWeeks: string[];                  // semanas com escudo extra comprado
  soldierPillDates: string[];                  // dias com Poção de Foco ativa
  bossesDefeated: number;
  missionsCompletedTotal: number;
  measures?: Record<string, Measure>;          // medidas do "antes e depois"
  habitLinks?: Record<string, HabitLink>;      // a que desafio cada hábito (missão) pertence
  updatedAt?: string;                          // ISO — usado na sincronização

  // ── Ranks 2.0 ──
  /** Avaliação de despertar (vale a mais recente entre aparelhos). */
  assessment?: StoredAssessment;
  /** Aceites de termos/privacidade e do uso de dados de saúde (LGPD), com a versão do texto. */
  consents?: Consents;
  /** Diário (dia → registro). */
  journal?: Record<string, JournalEntry>;
  /** Missões do catálogo: atividade e quantidade de cada missão (id → especificação). */
  questSpecs?: Record<string, QuestSpec>;
  /** Rank de cada atributo — DERIVADO da avaliação e do livro-razão, nunca mesclado. */
  attributeRanks?: AttributeRanks;
}

export type ItemBuffType =
  | 'xp_boost_all'
  | 'xp_boost_pillar'
  | 'extra_shield'
  | 'damage_boost';

export interface Item {
  id: string;
  name: string;
  type: 'relic' | 'gear' | 'scroll' | 'elixir';
  description: string;
  icon: string;
  rarity: 'common' | 'rare' | 'epic' | 'legendary';
  buffType: ItemBuffType;
  buffValue: number; // Ex: 15 para +15% XP
  targetPillar?: PillarId;
  isEquipped?: boolean;
  shopPrice?: number; // Itens vendidos na Loja do Sistema
}

export interface Adversary {
  id: string;
  number: number;
  name: string;
  title: string;
  level: number;
  maxHp: number;
  currentHp: number;
  pillarWeakness: PillarId;
  lore: string;
  avatarType: string;
  avatarEmoji?: string;
  rewardItem: Item;
  isDefeated: boolean;
}

export interface TeachingCard {
  id: string;
  title: string;
  pillarId: PillarId;
  wisdom: string;
  actionTip: string;
  concept: string;
  unlockedDay: number; // Desbloqueia ao atingir N "Dias Cumpridos" na jornada
  rarity: 'common' | 'rare' | 'legendary';
  kanji?: string;
  sealName?: string;
}

export interface NutritionLog {
  id: string;
  date: string;
  caloriesTarget: number;
  caloriesConsumed: number;
  proteinGrams: number;
  carbsGrams: number;
  fatGrams: number;
  meals: {
    name: string;
    calories: number;
    protein: number;
    time: string;
  }[];
}

export interface BodyJournalEntry {
  date: string;
  sleepHours: number;
  sleepQuality: 1 | 2 | 3 | 4 | 5;
  waterGlasses: number;
  notes?: string;
  sleepLogged?: boolean;
}

export interface TrainingLogEntry {
  id: string;
  date: string;
  category: 'forca' | 'resistencia' | 'mobilidade' | 'artes_marciais';
  exerciseName: string;
  sets: number;
  repsOrMinutes: string;
  rpeIntensity: number;
}

export interface ChallengeHabit {
  id: string;
  title: string;
  description?: string;
  pillarId?: PillarId;
  color?: string;
  completedDates: string[];
  createdAt: string;
}

/** Uma linha de uma seção do quadro (tarefa na lista, ou linha da tabela). */
export interface BoardRow {
  id: string;
  label: string;
  /** Tarefa opcional: dá recompensa, mas não entra na meta do dia. */
  optional?: boolean;
  /** Dias da semana em que a linha aparece (0 = domingo). Vazio/ausente = todos os dias. */
  weekdays?: number[];
  /** Primeiro dia (YYYY-MM-DD) em que a linha aparece. Ausente = desde o início. */
  activeFrom?: string;
  /** Último dia (YYYY-MM-DD) em que a linha aparece. Ausente = até o fim. */
  activeUntil?: string;
}

export interface BoardColumn {
  id: string;
  label: string;
}

/**
 * Seção do quadro de operação.
 *  - `list`: cada linha é uma tarefa com um único check.
 *  - `matrix`: tabela linhas × colunas (ex.: vídeo × rede social); cada célula é um check.
 */
export interface BoardSection {
  id: string;
  title: string;
  kind: 'list' | 'matrix';
  pillarId?: PillarId;
  color?: string;
  rows: BoardRow[];
  columns?: BoardColumn[];
  /**
   * Período em que a seção vale (YYYY-MM-DD, inclusive). Fora dele a seção some do dia
   * e não entra na meta. É assim que uma fase nova troca as tarefas sem apagar o histórico.
   */
  activeFrom?: string;
  activeUntil?: string;
}

/**
 * Fase de um quadro (ex.: "Fase 1", "Reestruturação", "Fase 2").
 * Só organiza a história do desafio: o progresso continua vindo das marcações.
 */
export interface BoardStage {
  id: string;
  label: string;
  /** Primeiro dia da fase (YYYY-MM-DD). */
  from: string;
  /** Último dia da fase (YYYY-MM-DD). Ausente = até o fim do desafio. */
  until?: string;
  /** Resumo do que a fase foi ou do que ela pede. */
  note?: string;
}

/** Data marcante dentro do desafio (ex.: Black Friday). */
export interface BoardMilestone {
  id: string;
  date: string; // YYYY-MM-DD
  label: string;
}

/** Estado de um desafio — sempre CALCULADO (ver `core/challenges.ts`), nunca decidido na hora. */
export type ChallengeState = 'scheduled' | 'active' | 'completed' | 'failed' | 'abandoned';

/**
 * Desafio (modelo único). Guarda só DEFINIÇÃO e DECISÕES do caçador.
 * Dia atual, dias cumpridos, faltas, adesão e o estado (em curso, concluído…)
 * são derivados das marcações.
 */
export interface UserChallenge {
  /** 2 = modelo único. Registros sem `v` vêm do formato antigo e são convertidos. */
  v?: number;
  id: string;
  title: string;
  description?: string;
  category?: string;
  icon?: string;
  targetDays: number;
  startDate: string;
  endDate?: string;
  /** Espelho do estado calculado, para telas antigas. Não é um fato: nunca é mesclado. */
  status: 'active' | 'completed' | 'paused' | 'archived';
  isOfficial66?: boolean;
  /** Formato antigo dos hábitos de desafios personalizados (convertidos em missões). */
  habits: ChallengeHabit[];
  createdAt: string;
  completedAt?: string;

  // ── Regras ──
  /** Modo Elite: +20% de XP, sem escudo e qualquer falta encerra o desafio. */
  isEliteMode?: boolean;
  /** Dia (local) em que o desafio foi criado — esse dia nunca conta como falta. */
  createdOn?: string;
  /** Dias anteriores a esta data não contam como falta. */
  graceBefore?: string;
  cycleNumber?: number;

  // ── Decisões do caçador ──
  /** Encerrado pelo caçador antes do fim (concluído antes ou abandonado). */
  closedAt?: string;
  /** Último dia que conta (YYYY-MM-DD) quando encerrado pelo caçador. */
  closedOn?: string;
  closeKind?: 'completed' | 'abandoned';
  /** Última edição de título, duração, regras, estrutura ou decisão (vence na mesclagem). */
  updatedAt?: string;

  rewardXp?: number;
  rewardRyo?: number;

  // ── Quadro de operação (format = 'board') ──
  /** 'habits' (padrão): um cartão por hábito. 'board': seções compactas com listas e tabelas. */
  format?: 'habits' | 'board';
  sections?: BoardSection[];
  /** Marcações do quadro: data → chaves das células marcadas (derivado de `cellStamps`). */
  marks?: Record<string, string[]>;
  /** Cada marcar/desmarcar de célula com seu instante: `data|célula` → registro. Vence o mais recente. */
  cellStamps?: Record<string, { on: boolean; at: string }>;
  /** % das tarefas obrigatórias para o dia contar como cumprido (padrão 80). */
  dailyGoalPct?: number;
  milestones?: BoardMilestone[];
  /** Fases do quadro, em ordem. */
  stages?: BoardStage[];
  /** Ajustes automáticos já aplicados a este quadro (ids de `BOARD_FIXES`). */
  boardFixes?: string[];
}

/** Um aceite: qual versão do texto e quando. */
export interface ConsentRecord {
  version: string;
  at: string;
}

/** Diário: um registro por dia (texto, humor). Vale o editado por último; apagar deixa lápide. */
export interface JournalEntry {
  /** Dia (YYYY-MM-DD), também é a chave. */
  date: string;
  text: string;
  /** 1 (péssimo) a 5 (ótimo). */
  mood?: 1 | 2 | 3 | 4 | 5;
  /** Instante da última edição. */
  at: string;
  deleted?: boolean;
}

export interface Consents {
  /** Termos de uso e Política de Privacidade. */
  terms?: ConsentRecord;
  /** Dados de saúde e bem-estar (art. 11, I, LGPD). */
  health?: ConsentRecord;
}
