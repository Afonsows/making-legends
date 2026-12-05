import { describe, expect, it } from 'vitest';
import { actionsFor, catalogTitle, halfAmount, lowerAmount, lowerRank } from '../core/stuck';

const spec = (activityId: string, amount?: number) => ({ activityId, amount, at: '2026-12-05T10:00:00.000Z' });

describe('Travei neste hábito', () => {
  it('desce a quantidade para o mínimo do rank anterior', () => {
    expect(lowerAmount(spec('corrida', 8))).toEqual({ amount: 3, rank: 'D' });
    expect(lowerAmount(spec('leitura', 30))).toEqual({ amount: 15, rank: 'D' });
    // Já no Rank E: não dá para descer
    expect(lowerAmount(spec('corrida', 2))).toBeNull();
    // Missão sem medida (rank fixo)
    expect(lowerAmount(spec('acordar'))).toBeNull();
  });

  it('divide pela metade respeitando o passo e o mínimo do E', () => {
    expect(halfAmount(spec('corrida', 8))).toEqual({ amount: 4, rank: 'D' });
    expect(halfAmount(spec('meditacao', 10))).toEqual({ amount: 5, rank: 'E' });
    // Metade fica abaixo do Rank E
    expect(halfAmount(spec('passos', 5000))).toBeNull();
  });

  it('monta o título do catálogo com vírgula decimal', () => {
    expect(catalogTitle(spec('corrida', 3), 2.5)).toBe('Correr 2,5 km');
    expect(catalogTitle(spec('leitura', 30), 15)).toBe('Ler 15 páginas');
  });

  it('só oferece ajustes que funcionam para a missão', () => {
    expect(lowerRank('E')).toBeNull();
    expect(lowerRank('C')).toBe('D');
    // Missão livre: pode descer o rank, não pode diminuir quantidade
    expect(actionsFor('dificil', { rank: 'C' }, undefined)).toEqual(['baixar-rank', 'dividir', 'mini']);
    // Catálogo com medida: diminui a quantidade, rank vem da medida
    expect(actionsFor('dificil', { rank: 'C' }, spec('corrida', 8))).toEqual(['diminuir', 'dividir', 'mini']);
    // Livre no Rank E: nada de descer rank
    expect(actionsFor('cansaco', { rank: 'E' }, undefined)).toEqual(['horario', 'mini']);
    expect(actionsFor('esquecimento', { rank: 'E' }, undefined)).toEqual(['lembrete', 'juntar', 'horario']);
  });
});
