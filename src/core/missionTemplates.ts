import { MissionRank, PillarId } from '../theme/types';
import { Mission, TimeOfDay } from './types';

/**
 * MODELOS DE MISSÃO
 * ─────────────────────────────────────────────────────────────
 * Missões prontas, cada uma com a sua cena animada, o passo a passo
 * e a ficha (séries, repetições, tempo...). Nada disso é salvo na
 * missão: o modelo é encontrado pelo título, então funciona em todos
 * os aparelhos sem mudar o formato dos dados. Missões criadas à mão
 * ganham a cena pelo título (palavras-chave) ou pelo atributo.
 */

export type SceneId =
  | 'pushups'
  | 'squats'
  | 'situps'
  | 'run'
  | 'walk'
  | 'stretch'
  | 'read'
  | 'study'
  | 'focus'
  | 'meditate'
  | 'water'
  | 'sleep'
  | 'nophone'
  | 'meal'
  | 'generic';

export interface MissionSpec {
  label: string;
  value: string;
}

export interface MissionTemplate {
  id: string;
  title: string;
  category: 'Treino' | 'Mente' | 'Foco' | 'Vitalidade' | 'Disciplina';
  pillarId: PillarId;
  rank: MissionRank;
  timeOfDay: TimeOfDay;
  scene: SceneId;
  description: string;
  steps: string[];
  specs: MissionSpec[];
  tip?: string;
}

export const MISSION_TEMPLATES: MissionTemplate[] = [
  // ── Treino (Força) ──
  {
    id: 'flexoes',
    title: 'Flexões',
    category: 'Treino',
    pillarId: 'taijutsu',
    rank: 'D',
    timeOfDay: 'morning',
    scene: 'pushups',
    description: 'Desça o corpo até o peito quase tocar o chão e suba de volta, mantendo uma linha reta da cabeça aos calcanhares.',
    steps: ['Mãos um pouco mais abertas que os ombros.', 'Abdômen firme, quadril alinhado.', 'Desça em 2 segundos, suba em 1.'],
    specs: [
      { label: 'Séries', value: '3' },
      { label: 'Repetições', value: '15' },
      { label: 'Descanso', value: '60 s' },
      { label: 'Calorias', value: '~70 kcal' },
    ],
    tip: 'Cotovelos a 45° do corpo. Se ficar pesado, apoie os joelhos.',
  },
  {
    id: 'agachamentos',
    title: 'Agachamentos',
    category: 'Treino',
    pillarId: 'taijutsu',
    rank: 'D',
    timeOfDay: 'morning',
    scene: 'squats',
    description: 'Sente para trás como se fosse numa cadeira, coxas paralelas ao chão, e suba empurrando o chão.',
    steps: ['Pés na largura dos ombros.', 'Joelhos acompanham a ponta dos pés.', 'Peito aberto, olhar à frente.'],
    specs: [
      { label: 'Séries', value: '3' },
      { label: 'Repetições', value: '20' },
      { label: 'Descanso', value: '60 s' },
      { label: 'Calorias', value: '~80 kcal' },
    ],
    tip: 'Calcanhares sempre no chão.',
  },
  {
    id: 'abdominais',
    title: 'Abdominais',
    category: 'Treino',
    pillarId: 'taijutsu',
    rank: 'E',
    timeOfDay: 'morning',
    scene: 'situps',
    description: 'Deitado, joelhos dobrados, suba o tronco contraindo o abdômen e desça devagar.',
    steps: ['Mãos cruzadas no peito.', 'Suba até as escápulas saírem do chão.', 'Solte o ar ao subir.'],
    specs: [
      { label: 'Séries', value: '3' },
      { label: 'Repetições', value: '20' },
      { label: 'Descanso', value: '45 s' },
      { label: 'Calorias', value: '~40 kcal' },
    ],
    tip: 'Não puxe o pescoço com as mãos.',
  },
  {
    id: 'corrida-5k',
    title: 'Corrida de 5 km',
    category: 'Treino',
    pillarId: 'taijutsu',
    rank: 'B',
    timeOfDay: 'morning',
    scene: 'run',
    description: 'Corra 5 km num ritmo em que ainda dá para falar frases curtas.',
    steps: ['Aqueça 5 minutos caminhando.', 'Mantenha o ritmo constante.', 'Desaqueça e alongue no final.'],
    specs: [
      { label: 'Distância', value: '5 km' },
      { label: 'Tempo', value: '30–40 min' },
      { label: 'Calorias', value: '~350 kcal' },
    ],
    tip: 'Passadas curtas e rápidas cansam menos que passadas longas.',
  },
  {
    id: 'caminhada',
    title: 'Caminhada de 30 min',
    category: 'Treino',
    pillarId: 'taijutsu',
    rank: 'D',
    timeOfDay: 'anytime',
    scene: 'walk',
    description: 'Caminhe em ritmo firme por 30 minutos, de preferência ao ar livre.',
    steps: ['Ritmo em que você sente a respiração mais forte.', 'Braços soltos acompanhando o passo.', 'Sem celular na mão.'],
    specs: [
      { label: 'Tempo', value: '30 min' },
      { label: 'Passos', value: '~3.500' },
      { label: 'Calorias', value: '~150 kcal' },
    ],
  },
  {
    id: 'treino-completo',
    title: 'Treino completo de força',
    category: 'Treino',
    pillarId: 'taijutsu',
    rank: 'C',
    timeOfDay: 'morning',
    scene: 'pushups',
    description: 'Circuito: flexões, agachamentos, abdominais e prancha, sem pausa entre os exercícios.',
    steps: ['15 flexões', '20 agachamentos', '20 abdominais', '45 s de prancha', 'Descanse 90 s e repita.'],
    specs: [
      { label: 'Voltas', value: '4' },
      { label: 'Tempo', value: '~35 min' },
      { label: 'Calorias', value: '~250 kcal' },
    ],
    tip: 'Registre o treino no Arsenal para ganhar o XP extra de Força.',
  },
  {
    id: 'alongamento',
    title: 'Alongamento e mobilidade',
    category: 'Treino',
    pillarId: 'taijutsu',
    rank: 'E',
    timeOfDay: 'evening',
    scene: 'stretch',
    description: 'Alongue o corpo todo devagar, segurando cada posição.',
    steps: ['Pescoço e ombros', 'Costas e quadril', 'Posterior da coxa e panturrilha'],
    specs: [
      { label: 'Tempo', value: '10 min' },
      { label: 'Cada posição', value: '30 s' },
    ],
    tip: 'Respire fundo e nunca force até doer.',
  },

  // ── Mente (Inteligência) ──
  {
    id: 'leitura-20',
    title: 'Ler 20 páginas',
    category: 'Mente',
    pillarId: 'ninjutsu',
    rank: 'D',
    timeOfDay: 'evening',
    scene: 'read',
    description: 'Leia 20 páginas de um livro e anote uma ideia que você vai aplicar.',
    steps: ['Celular em outro cômodo.', 'Leia com um lápis na mão.', 'No fim, escreva 1 ideia em uma frase.'],
    specs: [
      { label: 'Páginas', value: '20' },
      { label: 'Tempo', value: '~30 min' },
    ],
    tip: 'Ler no mesmo horário todo dia vira hábito mais rápido.',
  },
  {
    id: 'estudo-profundo',
    title: 'Sessão de estudo',
    category: 'Mente',
    pillarId: 'ninjutsu',
    rank: 'C',
    timeOfDay: 'afternoon',
    scene: 'study',
    description: 'Estude um tema por 45 minutos e termine explicando o que aprendeu com as suas palavras.',
    steps: ['Defina o que quer aprender antes de começar.', 'Estude 45 min sem interrupção.', 'Escreva um resumo de 3 linhas.'],
    specs: [
      { label: 'Tempo', value: '45 min' },
      { label: 'Entrega', value: 'Resumo de 3 linhas' },
    ],
    tip: 'Explicar em voz alta é o teste: se travar, volte ao trecho.',
  },
  {
    id: 'idioma',
    title: 'Praticar um idioma',
    category: 'Mente',
    pillarId: 'ninjutsu',
    rank: 'E',
    timeOfDay: 'anytime',
    scene: 'study',
    description: '15 minutos de prática de um idioma: vocabulário, áudio ou conversa.',
    steps: ['Revise as palavras de ontem.', 'Aprenda 10 novas.', 'Fale ou escreva 3 frases com elas.'],
    specs: [
      { label: 'Tempo', value: '15 min' },
      { label: 'Palavras novas', value: '10' },
    ],
  },

  // ── Foco (Percepção) ──
  {
    id: 'foco-profundo',
    title: 'Trabalho focado (90 min)',
    category: 'Foco',
    pillarId: 'genjutsu',
    rank: 'B',
    timeOfDay: 'morning',
    scene: 'focus',
    description: 'Um bloco de 90 minutos na tarefa mais importante do dia, sem distrações.',
    steps: ['Escolha UMA tarefa.', 'Notificações desligadas, celular longe.', 'Só pare no fim do bloco.'],
    specs: [
      { label: 'Tempo', value: '90 min' },
      { label: 'Pausas', value: 'Nenhuma' },
    ],
    tip: 'Deixe uma folha ao lado para anotar o que vier à cabeça e voltar ao foco.',
  },
  {
    id: 'pomodoro',
    title: 'Bloco de foco (25 min)',
    category: 'Foco',
    pillarId: 'genjutsu',
    rank: 'D',
    timeOfDay: 'afternoon',
    scene: 'focus',
    description: 'Um Pomodoro de 25 minutos sem celular. Use o timer do Arsenal.',
    steps: ['Defina a tarefa.', 'Inicie o timer no Arsenal.', 'Ao terminar, 5 minutos de pausa.'],
    specs: [
      { label: 'Tempo', value: '25 min' },
      { label: 'Pausa', value: '5 min' },
    ],
  },
  {
    id: 'meditacao',
    title: 'Meditação de 10 min',
    category: 'Foco',
    pillarId: 'genjutsu',
    rank: 'D',
    timeOfDay: 'morning',
    scene: 'meditate',
    description: 'Sente-se, feche os olhos e acompanhe a respiração por 10 minutos.',
    steps: ['Postura ereta e relaxada.', 'Atenção no ar entrando e saindo.', 'Distraiu? Volte à respiração, sem julgar.'],
    specs: [
      { label: 'Tempo', value: '10 min' },
      { label: 'Guia', value: 'Arsenal → Meditação' },
    ],
  },

  // ── Vitalidade ──
  {
    id: 'agua-2l',
    title: 'Beber 2 litros de água',
    category: 'Vitalidade',
    pillarId: 'espirito',
    rank: 'E',
    timeOfDay: 'anytime',
    scene: 'water',
    description: 'Beba 8 copos de 250 ml ao longo do dia.',
    steps: ['Um copo ao acordar.', 'Um copo antes de cada refeição.', 'Garrafa sempre por perto.'],
    specs: [
      { label: 'Meta', value: '2 L' },
      { label: 'Copos', value: '8 × 250 ml' },
    ],
    tip: 'Registre os copos no Arsenal para ganhar o XP de Vitalidade.',
  },
  {
    id: 'sono-8h',
    title: 'Dormir 8 horas',
    category: 'Vitalidade',
    pillarId: 'espirito',
    rank: 'D',
    timeOfDay: 'evening',
    scene: 'sleep',
    description: 'Deite no horário para ter 8 horas de sono.',
    steps: ['Telas desligadas 30 min antes.', 'Quarto escuro e fresco.', 'Mesmo horário todos os dias.'],
    specs: [
      { label: 'Sono', value: '8 h' },
      { label: 'Telas', value: 'Off 30 min antes' },
    ],
  },
  {
    id: 'refeicao-limpa',
    title: 'Refeição saudável',
    category: 'Vitalidade',
    pillarId: 'espirito',
    rank: 'E',
    timeOfDay: 'afternoon',
    scene: 'meal',
    description: 'Uma refeição com proteína, vegetais e sem ultraprocessados.',
    steps: ['Metade do prato com vegetais.', 'Uma porção de proteína.', 'Coma devagar, sem tela.'],
    specs: [
      { label: 'Proteína', value: '~30 g' },
      { label: 'Vegetais', value: '½ prato' },
    ],
  },

  // ── Disciplina (Agilidade) ──
  {
    id: 'despertar-sem-telas',
    title: 'Despertar sem telas',
    category: 'Disciplina',
    pillarId: 'chakra',
    rank: 'D',
    timeOfDay: 'morning',
    scene: 'nophone',
    description: 'Nada de celular nos primeiros 30 minutos do dia.',
    steps: ['Celular fora do quarto ou no modo avião.', 'Beba água e se movimente.', 'Só depois abra mensagens.'],
    specs: [{ label: 'Sem telas', value: '30 min' }],
  },
  {
    id: 'comece-pelo-dificil',
    title: 'Comece pelo mais difícil',
    category: 'Disciplina',
    pillarId: 'chakra',
    rank: 'D',
    timeOfDay: 'morning',
    scene: 'focus',
    description: 'Comece a tarefa mais desconfortável do dia em menos de 2 minutos, antes de qualquer outra.',
    steps: ['Escolha a tarefa na noite anterior.', 'Faça os primeiros 2 minutos.', 'O resto vem com o embalo.'],
    specs: [{ label: 'Para começar', value: '< 2 min' }],
  },
  {
    id: 'planejar-amanha',
    title: 'Planejar o dia seguinte',
    category: 'Disciplina',
    pillarId: 'chakra',
    rank: 'E',
    timeOfDay: 'evening',
    scene: 'study',
    description: 'Escreva as 3 missões mais importantes de amanhã.',
    steps: ['Revise o dia em 2 minutos.', 'Escolha 3 prioridades.', 'Deixe tudo pronto para começar.'],
    specs: [
      { label: 'Tempo', value: '5 min' },
      { label: 'Prioridades', value: '3' },
    ],
  },
];

const normalize = (text: string) =>
  text
    .normalize('NFD')
    .replace(/[̀-ͯ]/g, '')
    .toLowerCase()
    .replace(/\s+/g, ' ')
    .trim();

const BY_TITLE = new Map(MISSION_TEMPLATES.map((t) => [normalize(t.title), t]));

/** Modelo da missão (pelo título exato), se ela veio de um modelo. */
export function templateForMission(mission: Pick<Mission, 'title'>): MissionTemplate | undefined {
  return BY_TITLE.get(normalize(mission.title));
}

const KEYWORDS: [RegExp, SceneId][] = [
  [/flex(ao|oes)|push/, 'pushups'],
  [/agach|squat/, 'squats'],
  [/abdomina|prancha/, 'situps'],
  [/corr(er|ida)|\bkm\b|run/, 'run'],
  [/caminh|passos|andar/, 'walk'],
  [/along|mobilidade|yoga/, 'stretch'],
  [/treino|academia|muscula|exercic|forca|movimento|calistenia/, 'pushups'],
  [/medita|respira|atencao plena/, 'meditate'],
  [/agua|hidrata/, 'water'],
  [/dorm|sono|deitar/, 'sleep'],
  [/refeic|comer|aliment|proteina|dieta|cozinh/, 'meal'],
  [/sem telas|celular|redes sociais|desligamento|tela/, 'nophone'],
  [/ler\b|leitura|livro|pagina/, 'read'],
  [/estud|curso|idioma|ingles|aula|revis|anot|planej|diario|escrev/, 'study'],
  [/foco|pomodoro|deep work|trabalh|projeto|tarefa|bloco/, 'focus'],
];

const BY_PILLAR: Record<PillarId, SceneId> = {
  taijutsu: 'pushups',
  ninjutsu: 'read',
  genjutsu: 'focus',
  chakra: 'focus',
  espirito: 'meditate',
};

/** Cena da missão: do modelo, das palavras do título ou do atributo. */
export function sceneForMission(mission: Pick<Mission, 'title' | 'pillarId'>): SceneId {
  const template = templateForMission(mission);
  if (template) return template.scene;
  const text = normalize(mission.title);
  const hit = KEYWORDS.find(([re]) => re.test(text));
  return hit ? hit[1] : BY_PILLAR[mission.pillarId] || 'generic';
}
