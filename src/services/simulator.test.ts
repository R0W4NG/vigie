import { describe, expect, it } from 'vitest';

import { simulate } from './simulator';

describe('simulate (intérêts composés)', () => {
  it('sans rendement, la valeur finale est égale au total versé', () => {
    const last = simulate(1000, 100, 0, 2).at(-1)!;
    expect(last.invested).toBe(1000 + 24 * 100);
    expect(last.value).toBeCloseTo(last.invested, 6);
  });

  it('un capital seul à 5 % par an double en environ 14,2 ans', () => {
    const points = simulate(1000, 0, 5, 15);
    expect(points[10].value).toBeCloseTo(1000 * 1.05 ** 10, 4);
    expect(points).toHaveLength(16); // année 0 à 15
  });
});
