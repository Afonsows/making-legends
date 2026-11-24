import { TeachingCard } from './types';

export const teachingCards: TeachingCard[] = [
  // Dia 1: Força (Corpo) - Comum
  {
    id: 'card_tai_01',
    title: 'A Lâmina é o Próprio Corpo',
    pillarId: 'taijutsu',
    wisdom: 'O caçador não busca armas externas antes de dominar seu próprio veículo biológico. A postura e a respiração são os primeiros golpes.',
    actionTip: 'Realize 15 minutos de mobilidade ou caminhada consciente hoje sem o celular.',
    concept: 'Condicionamento Físico & Postura',
    unlockedDay: 1,
    rarity: 'common',
    kanji: 'FOR',
    sealName: 'Registro da Postura Primordial',
  },

  // Dia 2: Inteligência (Mente) - Comum
  {
    id: 'card_nin_01',
    title: 'A Mente que Tudo Absorve',
    pillarId: 'ninjutsu',
    wisdom: 'Dez páginas lidas com atenção profunda superam cem horas de consumo passivo. O conhecimento aplicado é a verdadeira magia.',
    actionTip: 'Leia pelo menos 15 minutos de um livro instrutivo e anote 1 insight acionável.',
    concept: 'Leitura Ativa & Retenção',
    unlockedDay: 2,
    rarity: 'common',
    kanji: 'INT',
    sealName: 'Registro da Absorção Ativa',
  },

  // Dia 3: Agilidade (Disciplina) - Comum
  {
    id: 'card_cha_01',
    title: 'A Regra dos Dois Minutos',
    pillarId: 'chakra',
    wisdom: 'O início de um hábito é a parte mais pesada. Reduza o atrito inicial para que a sua energia comece a fluir naturalmente.',
    actionTip: 'Execute o primeiro passo da sua tarefa mais difícil em menos de 120 segundos.',
    concept: 'Eliminação de Atrito',
    unlockedDay: 3,
    rarity: 'common',
    kanji: 'AGI',
    sealName: 'Registro do Impulso Inicial',
  },

  // Dia 4: Vitalidade (Confiança) - Comum
  {
    id: 'card_esp_01',
    title: 'Ação Precede a Motivação',
    pillarId: 'espirito',
    wisdom: 'O novato espera a vontade surgir para agir. O veterano age para que o fogo do espírito se acenda durante a marcha.',
    actionTip: 'Não espere estar inspirado. Comece mesmo com 1% de energia.',
    concept: 'Autoiniciativa',
    unlockedDay: 4,
    rarity: 'common',
    kanji: 'VIT',
    sealName: 'Registro da Faísca Interior',
  },

  // Dia 5: Percepção (Foco) - Comum
  {
    id: 'card_gen_01',
    title: 'O Escudo Contra as Ilusões',
    pillarId: 'genjutsu',
    wisdom: 'O mundo moderno lança ilusões contínuas: notificações, feeds infinitos e distrações passageiras. Silencie o ruído.',
    actionTip: 'Coloque o smartphone em outro cômodo durante sua próxima sessão de 25 minutos.',
    concept: 'Higiene Digital & Foco',
    unlockedDay: 5,
    rarity: 'common',
    kanji: 'PER',
    sealName: 'Registro do Silêncio Exterior',
  },

  // Dia 8: Força (Corpo) - Raro
  {
    id: 'card_tai_02',
    title: 'Resistência Sob Tensão',
    pillarId: 'taijutsu',
    wisdom: 'O músculo só cresce quando confrontado com a resistência. O cansaço passageiro é o preço da vitalidade duradoura.',
    actionTip: 'Termine seu treino com 1 série a mais de esforço focado.',
    concept: 'Sobrecarga Progressiva',
    unlockedDay: 8,
    rarity: 'rare',
    kanji: 'FOR',
    sealName: 'Registro da Tensão Invicta',
  },

  // Dia 12: Inteligência (Mente) - Raro
  {
    id: 'card_nin_02',
    title: 'O Princípio da Síntese',
    pillarId: 'ninjutsu',
    wisdom: 'Se você não consegue explicar um conceito com palavras simples a um aspirante, você ainda não o domina por completo.',
    actionTip: 'Explique para si mesmo em voz alta o que você aprendeu hoje.',
    concept: 'Técnica de Feynman',
    unlockedDay: 12,
    rarity: 'rare',
    kanji: 'INT',
    sealName: 'Registro da Clareza Verbal',
  },

  // Dia 15: Agilidade (Disciplina) - Raro
  {
    id: 'card_cha_02',
    title: 'A Regra da Não-Interrupção',
    pillarId: 'chakra',
    wisdom: 'Nunca falhe dois dias seguidos. Um dia perdido é um acidente biológico; dois dias seguidos é o início de um novo hábito negativo.',
    actionTip: 'Se o dia estiver caótico, cumpra ao menos a versão mínima (Rank E) de cada missão.',
    concept: 'Consistência Não-Linear',
    unlockedDay: 15,
    rarity: 'rare',
    kanji: 'AGI',
    sealName: 'Registro do Fluxo Contínuo',
  },

  // Dia 18: Força (Corpo) - Lendário
  {
    id: 'card_tai_03',
    title: 'O Sono dos Mestres',
    pillarId: 'taijutsu',
    wisdom: 'Durante o descanso noturno, as fibras se reconstroem e a mente se recarrega. Quem não domina o sono, perde antes de começar.',
    actionTip: 'Desligue telas 45 minutos antes de dormir hoje à noite.',
    concept: 'Recuperação & Higiene do Sono',
    unlockedDay: 18,
    rarity: 'legendary',
    kanji: 'FOR',
    sealName: 'Registro da Regeneração Sagrada',
  },

  // Dia 20: Vitalidade (Confiança) - Raro
  {
    id: 'card_esp_02',
    title: 'O Desconforto como Bússola',
    pillarId: 'espirito',
    wisdom: 'Onde há desconforto voluntário e produtivo, é exatamente onde você deve avançar. Ali reside a sua próxima evolução.',
    actionTip: 'Faça aquela ligação ou tarefa desconfortável que você está adiando.',
    concept: 'Exposição Voluntária',
    unlockedDay: 20,
    rarity: 'rare',
    kanji: 'VIT',
    sealName: 'Registro da Marcha Noturna',
  },

  // Dia 22: Percepção (Foco) - Raro
  {
    id: 'card_gen_02',
    title: 'O Estado de Vácuo (Deep Work)',
    pillarId: 'genjutsu',
    wisdom: '90 minutos de foco monástico e indivisível geram mais impacto do que 8 horas de multitarefa fragmentada.',
    actionTip: 'Bloqueie uma janela matinal de 45 minutos para seu projeto mais importante.',
    concept: 'Trabalho Profundo',
    unlockedDay: 22,
    rarity: 'rare',
    kanji: 'PER',
    sealName: 'Registro do Santuário Mental',
  },

  // Dia 25: Inteligência (Mente) - Lendário
  {
    id: 'card_nin_03',
    title: 'A Biblioteca Mental',
    pillarId: 'ninjutsu',
    wisdom: 'Conhecimentos interconectados geram intuição tática. Conecte o que aprendeu com suas metas de vida.',
    actionTip: 'Revise suas anotações da semana por 10 minutos.',
    concept: 'Modelos Mentais',
    unlockedDay: 25,
    rarity: 'legendary',
    kanji: 'INT',
    sealName: 'Registro dos Cem Arquivos',
  },

  // Dia 33: Agilidade (Disciplina) - Lendário
  {
    id: 'card_cha_03',
    title: 'A Forja dos 66 Dias',
    pillarId: 'chakra',
    wisdom: 'A neuroplasticidade cerebral leva cerca de 66 dias para transformar esforço consciente em trilha neural automática.',
    actionTip: 'Observe como hábitos do dia 1 já exigem metade da força de vontade hoje.',
    concept: 'Automatização Neural (UCL)',
    unlockedDay: 33,
    rarity: 'legendary',
    kanji: 'AGI',
    sealName: 'Registro da Neuro-Metamorfose',
  },

  // Dia 40: Vitalidade (Confiança) - Lendário
  {
    id: 'card_esp_03',
    title: 'A Identidade Forjada',
    pillarId: 'espirito',
    wisdom: 'Você não é seus erros passados. Você é o padrão de ações que decide sustentar hoje.',
    actionTip: 'Declare sua intenção como caçador diante do seu próprio espelho.',
    concept: 'Mudança de Identidade',
    unlockedDay: 40,
    rarity: 'legendary',
    kanji: 'VIT',
    sealName: 'Registro do Soberano Interno',
  },

  // Dia 48: Percepção (Foco) - Lendário
  {
    id: 'card_gen_03',
    title: 'A Presença Suprema',
    pillarId: 'genjutsu',
    wisdom: 'A ansiedade vive no amanhã; o remorso vive no ontem. O poder do golpe só existe no milésimo de segundo do agora.',
    actionTip: 'Faça 3 minutos de respiração consciente antes de iniciar qualquer trabalho complexo.',
    concept: 'Mindfulness Tático',
    unlockedDay: 48,
    rarity: 'legendary',
    kanji: 'PER',
    sealName: 'Registro do Instante Eterno',
  },
];
