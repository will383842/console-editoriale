import { describe, expect, it } from 'vitest';
import { ajouterJours, ecartJours, jourParis, prochainAllumagePossible } from '../src/index';

describe('jour à Paris', () => {
  it.each([
    // hiver : UTC+1
    ['2027-01-05T22:59:59.999Z', '2027-01-05'],
    ['2027-01-05T23:00:00.000Z', '2027-01-06'],
    // été : UTC+2
    ['2027-07-05T21:59:59.999Z', '2027-07-05'],
    ['2027-07-05T22:00:00.000Z', '2027-07-06'],
    // passage à l'heure d'été, le 28 mars 2027
    ['2027-03-27T23:00:00.000Z', '2027-03-28'],
    ['2027-03-28T21:59:59.000Z', '2027-03-28'],
    ['2027-03-28T22:00:00.000Z', '2027-03-29'],
    // retour à l'heure d'hiver, le 31 octobre 2027
    ['2027-10-30T22:00:00.000Z', '2027-10-31'],
    ['2027-10-31T22:59:59.000Z', '2027-10-31'],
    ['2027-10-31T23:00:00.000Z', '2027-11-01'],
  ])('%s → %s', (instant, jour) => {
    expect(jourParis(instant)).toBe(jour);
  });

  it('refuse un instant illisible', () => {
    expect(() => jourParis('hier')).toThrow(RangeError);
  });

  it('compte les jours du calendrier, pas les heures', () => {
    expect(ajouterJours('2027-03-27', 2)).toBe('2027-03-29');
    expect(ajouterJours('2027-12-31', 1)).toBe('2028-01-01');
    expect(ajouterJours('2028-02-28', 1)).toBe('2028-02-29');
    expect(ecartJours('2027-03-27', '2027-03-29')).toBe(2);
    expect(ecartJours('2027-03-29', '2027-03-27')).toBe(-2);
  });
});

describe('prochain allumage possible (cadence de 14 jours)', () => {
  const maintenant = '2027-03-10T09:00:00.000Z';
  it('est aujourd’hui sans allumage précédent', () => {
    expect(prochainAllumagePossible(null, maintenant)).toBe('2027-03-10');
  });
  it('est 14 jours après le dernier', () => {
    expect(prochainAllumagePossible('2027-03-01T09:00:00.000Z', maintenant)).toBe('2027-03-15');
  });
  it('n’est jamais dans le passé', () => {
    expect(prochainAllumagePossible('2026-01-01T09:00:00.000Z', maintenant)).toBe('2027-03-10');
  });
  it('part du jour de Paris du dernier allumage', () => {
    expect(prochainAllumagePossible('2027-03-01T23:30:00.000Z', maintenant)).toBe('2027-03-16');
  });
});
