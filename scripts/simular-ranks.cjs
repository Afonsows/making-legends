// Sistema de Ranks 2.0 — Pontos de Rank (PR) por atributo.
// O XP continua como hoje (nível, Ouro, chefes). O rank de cada atributo sobe com PR + prova + constância.
// Uso: node scripts/simular-ranks.cjs [PR por subida, ex. 200,700,1800,4500,10000]
const RANKS = ['E', 'D', 'C', 'B', 'A', 'S'];
const SLOTS = [5, 6, 7, 8, 9, 10]; // missões que pagam por dia, pelo rank de caçador
const PR_OWN = 10; // missão do seu rank
const PR_UP = 40; // desafio de rank (um acima, 1 por semana por atributo)
const PENALTY = 0.2; // perde 1/5 do que a missão perdida daria
const TRIAL = [2, 3, 4, 5, 6]; // desafios de rank concluídos (semanas diferentes) para a prova E→D … A→S
const GATE = [null, [0.6, 28], [0.7, 28], [0.8, 56], [0.85, 84]]; // constância: % de dias cumpridos na janela
const UP_DIFF = [1, 0.85, 0.7, 0.5, 0.3]; // chance relativa de concluir um desafio do rank de cima (D … S)
const DAY_GOAL = [0.5, 0.6, 0.7, 0.75, 0.8, 0.85];

function simulate(T, arch, { focus = 3, years = 6, runs = 600, seed = 7 } = {}) {
  let s = seed;
  const rnd = () => ((s = (s * 1103515245 + 12345) % 2147483648) / 2147483648);
  const reach = RANKS.map(() => []);
  for (let run = 0; run < runs; run++) {
    let r = 0, pr = 0, ch = 0;
    const hist = [];
    for (let d = 1; d <= years * 365 && r < 5; d++) {
      const m = Math.min(arch.m, SLOTS[r] / focus);
      const p = Math.max(0.05, arch.p - (DAY_GOAL[r] - 0.5) * arch.goalSens);
      const ok = rnd() < p;
      hist.push(ok ? 1 : 0);
      if (ok) {
        pr += m * PR_OWN;
        if (d % 7 === 0 && rnd() < arch.c * UP_DIFF[r]) {
          pr += PR_UP;
          ch++;
        }
      } else {
        pr = Math.max(0, pr - PENALTY * m * PR_OWN);
      }
      const gate = GATE[r];
      const gateOk = !gate || (hist.length >= gate[1] && hist.slice(-gate[1]).reduce((a, b) => a + b, 0) / gate[1] >= gate[0]);
      if (pr >= T[r] && ch >= TRIAL[r] && gateOk) {
        r++;
        pr = 0;
        ch = 0;
        reach[r].push(d);
      }
    }
  }
  return reach.map((arr) => ({ pct: (arr.length / runs) * 100, median: arr.length ? arr.sort((a, b) => a - b)[Math.floor(arr.length / 2)] : null }));
}

const ARCH = {
  Lenda: { p: 0.95, m: 3, c: 0.95, goalSens: 0.15 },
  Dedicado: { p: 0.88, m: 2, c: 0.75, goalSens: 0.3 },
  Regular: { p: 0.72, m: 1.5, c: 0.5, goalSens: 0.5 },
  Casual: { p: 0.5, m: 1, c: 0.25, goalSens: 0.7 },
};

const T = (process.argv[2] || '200,700,1800,4000,9000').split(',').map(Number);
console.log('PR para a prova:', T.map((v, i) => `${RANKS[i]}→${RANKS[i + 1]} ${v}`).join(' · '));
const fmt = (d) => (d == null ? '—' : d < 60 ? `${d} d` : `${(d / 30.4).toFixed(1)} m`);
for (const [name, a] of Object.entries(ARCH)) {
  const res = simulate(T, a);
  console.log(name.padEnd(9), RANKS.slice(1).map((rk, i) => `${rk}: ${fmt(res[i + 1].median)} (${res[i + 1].pct.toFixed(0)}%)`).join('  '));
}
