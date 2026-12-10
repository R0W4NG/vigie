import { describe, expect, test } from 'vitest';

import { easterSunday, getMarketStatus, holidaysFor, japanHolidays, upcomingOpenings, zonedToUtc } from './marketHours';

const sorted = (s: Set<string>) => [...s].sort();

describe('jours fériés', () => {
  test('Pâques', () => {
    expect(easterSunday(2026)).toBe('2026-04-05');
    expect(easterSunday(2027)).toBe('2027-03-28');
  });

  test('NYSE 2026 (calendrier officiel)', () => {
    expect(sorted(holidaysFor('NYSE', 2026))).toEqual([
      '2026-01-01',
      '2026-01-19',
      '2026-02-16',
      '2026-04-03',
      '2026-05-25',
      '2026-06-19',
      '2026-07-03', // 4 juillet = samedi → vendredi
      '2026-09-07',
      '2026-11-26',
      '2026-12-25',
    ]);
  });

  test('NYSE 2027 : Noël un samedi → vendredi 24, Juneteenth un samedi → vendredi 18', () => {
    const h = holidaysFor('NYSE', 2027);
    expect(h.has('2027-12-24')).toBe(true);
    expect(h.has('2027-06-18')).toBe(true);
    expect(h.has('2027-07-05')).toBe(true);
    expect(h.has('2027-03-26')).toBe(true); // Good Friday
  });

  test('SIX 2026', () => {
    const h = holidaysFor('SIX', 2026);
    ['2026-01-02', '2026-04-03', '2026-04-06', '2026-05-14', '2026-05-25', '2026-12-24', '2026-12-31'].forEach((d) =>
      expect(h.has(d)).toBe(true),
    );
  });

  test('Londres 2027 : Noël samedi et Boxing Day dimanche → reportés au lundi 27 et mardi 28', () => {
    const h = holidaysFor('LSE', 2027);
    expect(h.has('2027-12-27')).toBe(true);
    expect(h.has('2027-12-28')).toBe(true);
  });

  test('Japon 2026 : jour sandwich du 22 septembre et remplacement du 6 mai', () => {
    const h = japanHolidays(2026);
    expect(h.has('2026-09-22')).toBe(true);
    expect(h.has('2026-05-06')).toBe(true);
    expect(h.has('2026-03-20')).toBe(true);
  });
});

describe('fuseaux horaires', () => {
  test('ouverture de New York en hiver et en été', () => {
    expect(zonedToUtc('2026-12-08', '09:30', 'America/New_York').toISOString()).toBe('2026-12-08T14:30:00.000Z');
    expect(zonedToUtc('2026-07-01', '09:30', 'America/New_York').toISOString()).toBe('2026-07-01T13:30:00.000Z');
  });

  test('ouverture de Zurich le jour du passage à l’heure d’été', () => {
    expect(zonedToUtc('2026-03-30', '09:00', 'Europe/Zurich').toISOString()).toBe('2026-03-30T07:00:00.000Z');
  });
});

describe('statut des marchés', () => {
  const now = new Date('2026-12-08T15:00:00Z'); // mardi, 16:00 à Zurich, 10:00 à New York

  test('SIX et NYSE ouverts, Tokyo fermé', () => {
    expect(getMarketStatus('SIX', now).state).toBe('open');
    expect(getMarketStatus('NYSE', now).state).toBe('open');
    const tokyo = getMarketStatus('TSE', now);
    expect(tokyo.state).toBe('closed');
    expect(tokyo.nextOpen?.toISOString()).toBe('2026-12-09T00:00:00.000Z');
  });

  test('pause de midi à Tokyo', () => {
    expect(getMarketStatus('TSE', new Date('2026-12-09T02:45:00Z')).state).toBe('lunch');
  });

  test('week-end de Noël à Zurich : prochaine ouverture le 28 décembre', () => {
    const status = getMarketStatus('SIX', new Date('2026-12-24T10:00:00Z'));
    expect(status.state).toBe('closed');
    expect(status.closedReason).toBe('holiday');
    expect(status.nextOpen?.toISOString()).toBe('2026-12-28T08:00:00.000Z');
  });

  test('prochaines ouvertures (sans week-end ni jour férié)', () => {
    const opens = upcomingOpenings('SIX', new Date('2026-12-23T12:00:00Z'), 7).map((d) => d.toISOString());
    expect(opens).toEqual(['2026-12-28T08:00:00.000Z', '2026-12-29T08:00:00.000Z', '2026-12-30T08:00:00.000Z']);
  });
});
