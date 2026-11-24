export type PillarId = 'taijutsu' | 'ninjutsu' | 'chakra' | 'espirito' | 'genjutsu';

export type UserRankId = 
  | 'aspirante'
  | 'genin'
  | 'chunin'
  | 'jonin'
  | 'anbu'
  | 'sannin'
  | 'kage';

export type MissionRank = 'E' | 'D' | 'C' | 'B' | 'A' | 'S';

export interface ThemePillarConfig {
  id: PillarId;
  name: string;             // Ex: "Força"
  categoryLabel: string;    // Ex: "Corpo"
  description: string;      // Ex: "Treino físico, postura, atividade"
  color: string;            // Hex / Tailwind color
  iconName: string;         // Nome do ícone
  badgeIcon: string;
  kanji: string;            // Ex: 'FOR'
}

export interface ThemeRankConfig {
  id: UserRankId;
  name: string;             // Ex: "Caçador Rank D"
  minLevel: number;         // Nível inicial para esse rank
  description: string;      // Descrição de lore
  badge: string;            // Insígnia/Emoji representativo
  titleColor: string;       // Cor de destaque do rank
  kanji: string;            // Ex: 'D'
  reading: string;          // Ex: 'ge-nin'
}

export interface ThemeMissionRankConfig {
  rank: MissionRank;
  label: string;            // Ex: "Rank E - Básico"
  xpReward: number;         // XP base
  ryoReward: number;        // Ouro base
  recommendedTime: string;  // Ex: "< 5 min"
  color: string;
  borderColor: string;
}

export interface ThemeProtocolPhaseConfig {
  phaseIndex: 1 | 2 | 3;
  name: string;             // Ex: "Despertar"
  daysRange: string;        // Ex: "Dias 1–22"
  tagline: string;          // Ex: "Desconstrução de velhos padrões e despertar da disciplina"
  quote: string;
  focus: string;
}

export interface ThemeVocabulary {
  appName: string;
  statusWindow: string;     // Ex: "Janela de Status"
  missionScroll: string;    // Ex: "Missões"
  duelMode: string;         // Ex: "Modo Duelo"
  hardMode: string;         // Ex: "Modo Elite / Treino Extremo"
  dailyCards: string;       // Ex: "Registros de Sabedoria"
  streakUnit: string;       // Ex: "Dias de Treino"
  shieldName: string;       // Ex: "Escudo de Tenacidade"
  villageHub: string;       // Ex: "Arsenal"
  levelUpMessage: string;
  duelVictoryMessage: string;
}

export interface ThemeConfig {
  id: string;
  displayName: string;
  vocabulary: ThemeVocabulary;
  pillars: Record<PillarId, ThemePillarConfig>;
  ranks: Record<UserRankId, ThemeRankConfig>;
  missionRanks: Record<MissionRank, ThemeMissionRankConfig>;
  protocolPhases: Record<1 | 2 | 3, ThemeProtocolPhaseConfig>;
  adversariesCount: number;
}
