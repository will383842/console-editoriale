import { describe, expect, it } from 'vitest';
import { jsonSur, lienSur, paragraphes, extrait } from '../src/lib/texte.ts';

describe('texte', () => {
  it('un extrait n’est jamais le texte entier', () => {
    for (const texte of ['Court.', 'Un texte de quelques mots seulement.', 'mot '.repeat(300), 'x'.repeat(900)]) {
      const e = extrait(texte);
      expect(e.endsWith('…')).toBe(true);
      expect(e.length).toBeLessThanOrEqual(201);
      // Un texte bref aussi : il en manque au moins le tiers.
      expect(e.length - 1).toBeLessThanOrEqual(Math.ceil((texte.trim().length * 2) / 3));
    }
  });
  it('ne garde que les liens http et https', () => {
    expect(lienSur('https://exemple.test/a')).toBe('https://exemple.test/a');
    for (const mauvais of ['javascript:alert(1)', ' JavaScript:alert(1)', 'data:text/html,x', '//exemple.test', '', null]) {
      expect(lienSur(mauvais)).toBeNull();
    }
  });
  it('découpe en paragraphes', () => {
    expect(paragraphes('Un.\n\n Deux.\n')).toEqual(['Un.', 'Deux.']);
  });
  it('les données structurées ne peuvent pas fermer la balise', () => {
    const sortie = jsonSur({ nom: '</script><script>x' });
    expect(sortie).not.toContain('<');
    expect(JSON.parse(sortie)).toEqual({ nom: '</script><script>x' });
  });
});
