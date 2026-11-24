/**
 * TRILHA "ATENÇÃO PLENA"
 * ─────────────────────────────────────────────────────────────
 * Programa de 8 semanas baseado no livro "Atenção Plena" (Mark Williams
 * e Danny Penman): uma prática principal por semana, feita em pelo menos
 * 6 dos 7 dias. A semana seguinte só libera depois disso — como o livro pede.
 *
 * Os textos de orientação aqui são resumos próprios; os áudios do livro
 * ficam por conta do usuário (ele cola o link de cada faixa).
 */

export interface MindfulnessWeek {
  week: number;
  title: string;
  practice: string;
  minutes: number;
  /** Faixa do áudio do livro correspondente (referência). */
  track: string;
  timesPerDay: number;
  /** Práticas de apoio da semana (opcionais). */
  extras: string[];
  /** Passo a passo resumido para praticar sem o áudio. */
  guidance: string[];
}

/** Dias de prática necessários para liberar a próxima semana. */
export const MINDFULNESS_DAYS_TO_UNLOCK = 6;

export const MINDFULNESS_WEEKS: MindfulnessWeek[] = [
  {
    week: 1,
    title: 'Corpo e respiração',
    practice: 'Meditação do corpo e da respiração',
    minutes: 8,
    track: 'Faixa 1',
    timesPerDay: 2,
    extras: ['Comer uma uva-passa com atenção total (uma vez)', 'Quebrar um hábito pequeno da rotina'],
    guidance: [
      'Sente-se com a coluna ereta e os pés no chão. Feche os olhos se quiser.',
      'Perceba os pontos de contato do corpo com a cadeira e o chão.',
      'Leve a atenção para a respiração na barriga: o ar entrando e saindo.',
      'Quando a mente fugir, perceba para onde foi e volte gentilmente à respiração.',
      'No fim, expanda a atenção para o corpo inteiro respirando.',
    ],
  },
  {
    week: 2,
    title: 'Escaneamento do corpo',
    practice: 'Escaneamento do corpo',
    minutes: 15,
    track: 'Faixa 2',
    timesPerDay: 2,
    extras: ['Quebrar um hábito pequeno da rotina'],
    guidance: [
      'Deite-se ou sente-se confortavelmente.',
      'Leve a atenção aos dedos do pé esquerdo e suba, parte por parte, pela perna.',
      'Faça o mesmo com a perna direita, depois tronco, braços, pescoço e cabeça.',
      'Apenas perceba as sensações, sem tentar mudar nada.',
      'Termine sentindo o corpo inteiro de uma vez.',
    ],
  },
  {
    week: 3,
    title: 'O rato no labirinto',
    practice: 'Movimento consciente + respiração e corpo',
    minutes: 16,
    track: 'Faixas 3 e 4',
    timesPerDay: 1,
    extras: ['Espaço de respiração de 3 minutos, 2× ao dia'],
    guidance: [
      'Faça alongamentos lentos, prestando atenção em cada sensação do movimento.',
      'Respeite seus limites: o objetivo é perceber, não forçar.',
      'Em seguida, sente-se e faça 8 minutos de atenção à respiração e ao corpo.',
      'Espaço de 3 minutos: 1) o que estou sentindo? 2) a respiração; 3) o corpo inteiro.',
    ],
  },
  {
    week: 4,
    title: 'Além do boato',
    practice: 'Meditação dos sons e pensamentos',
    minutes: 8,
    track: 'Faixa 5',
    timesPerDay: 2,
    extras: ['Espaço de respiração de 3 minutos, 2× ao dia'],
    guidance: [
      'Comece com alguns minutos de atenção à respiração.',
      'Abra a atenção para os sons: perto, longe, que chegam e vão embora.',
      'Depois observe os pensamentos do mesmo jeito: eventos que surgem e passam.',
      'Você não é os seus pensamentos. Apenas observe, como nuvens no céu.',
    ],
  },
  {
    week: 5,
    title: 'Encarar as dificuldades',
    practice: 'Explorando as dificuldades',
    minutes: 10,
    track: 'Faixa 6',
    timesPerDay: 1,
    extras: ['Respiração e corpo (faixa 4)', 'Espaço de respiração de 3 minutos, 2× ao dia'],
    guidance: [
      'Comece pela respiração e pelo corpo.',
      'Traga à mente uma dificuldade pequena e perceba onde ela aparece no corpo.',
      'Respire "para dentro" dessa região, com curiosidade e gentileza.',
      'Diga a si mesmo: "está tudo bem sentir isso".',
    ],
  },
  {
    week: 6,
    title: 'Presos no passado ou vivendo no presente?',
    practice: 'Meditação da bondade (amizade consigo)',
    minutes: 10,
    track: 'Faixa 7',
    timesPerDay: 1,
    extras: ['Espaço de respiração de 3 minutos, 2× ao dia', 'Um pequeno ato de gentileza'],
    guidance: [
      'Sente-se e acalme a respiração.',
      'Deseje a si mesmo: "que eu esteja em paz, que eu seja feliz, que eu fique bem".',
      'Estenda o desejo a alguém querido, a um desconhecido e a alguém difícil.',
      'Por fim, a todos os seres.',
    ],
  },
  {
    week: 7,
    title: 'Quando você parou de dançar?',
    practice: 'Combine 2 ou 3 práticas por dia',
    minutes: 15,
    track: 'À sua escolha',
    timesPerDay: 1,
    extras: ['Liste as atividades que te nutrem e as que te esgotam', 'Espaço de respiração de 3 minutos'],
    guidance: [
      'Escolha as práticas que mais te ajudaram nas semanas anteriores.',
      'Faça 2 ou 3 por dia, somando uns 15 minutos.',
      'Troque uma atividade que te esgota por uma que te nutre.',
    ],
  },
  {
    week: 8,
    title: 'Sua vida selvagem e preciosa',
    practice: 'Sua prática para a vida',
    minutes: 10,
    track: 'À sua escolha',
    timesPerDay: 1,
    extras: ['Espaço de respiração de 3 minutos quando precisar'],
    guidance: [
      'Defina a prática que você vai manter todos os dias daqui em diante.',
      'Escreva por que ela importa para você.',
      'O caminho não termina aqui: é uma prática para a vida.',
    ],
  },
];

/** Registro: semana → datas (YYYY-MM-DD) em que a prática principal foi feita. */
export type MindfulnessLog = Record<string, string[]>;

export interface WeekProgress {
  week: MindfulnessWeek;
  daysDone: number;
  unlocked: boolean;
  completed: boolean;
  doneToday: boolean;
}

/** Progresso de cada semana: liberada quando a anterior tem 6 dias de prática. */
export function mindfulnessProgress(log: MindfulnessLog = {}, today: string): WeekProgress[] {
  let previousCompleted = true;
  return MINDFULNESS_WEEKS.map((week) => {
    const dates = Array.from(new Set(log[String(week.week)] || []));
    const unlocked = previousCompleted;
    const completed = unlocked && dates.length >= MINDFULNESS_DAYS_TO_UNLOCK;
    previousCompleted = completed;
    return { week, daysDone: unlocked ? dates.length : 0, unlocked, completed, doneToday: dates.includes(today) };
  });
}

/** Semana em andamento: a primeira liberada e ainda não concluída (ou a última). */
export function currentMindfulnessWeek(log: MindfulnessLog = {}, today: string): WeekProgress {
  const list = mindfulnessProgress(log, today);
  return list.find((w) => w.unlocked && !w.completed) || list[list.length - 1];
}

/** Marca a prática do dia numa semana liberada (sem duplicar o dia). */
export function logMindfulnessDay(log: MindfulnessLog = {}, week: number, date: string, today: string): MindfulnessLog {
  const progress = mindfulnessProgress(log, today).find((w) => w.week.week === week);
  if (!progress?.unlocked) return log;
  const key = String(week);
  const dates = new Set(log[key] || []);
  dates.add(date);
  return { ...log, [key]: Array.from(dates).sort() };
}
