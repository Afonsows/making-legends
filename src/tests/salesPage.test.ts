import { describe, expect, it } from 'vitest';
import { perDayCents } from '../core/billing';

describe('página de vendas: preço por dia', () => {
  it('arredonda para cima no centavo, para nunca prometer menos do que custa', () => {
    expect(perDayCents(8990, 365)).toBe(25); // R$ 89,90 por ano = R$ 0,2463 por dia
    expect(perDayCents(1490, 30)).toBe(50);
    expect(perDayCents(1000, 3)).toBe(334);
  });
  it('vitalício não tem preço por dia', () => {
    expect(perDayCents(19900, null)).toBeNull();
    expect(perDayCents(19900, 0)).toBeNull();
  });
});
