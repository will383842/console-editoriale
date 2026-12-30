import { describe, expect, it } from 'vitest';
import { ecrituresDeNoms, unirNoms } from '../src/index';

describe('noms d’étiquettes et de supports', () => {
  it('garde la première écriture, dans l’ordre', () => {
    expect(unirNoms(['Presse', 'site', 'presse', 'PRESSE'])).toEqual(['Presse', 'site']);
  });
  it('compte les lettres accentuées, même écrites en deux morceaux', () => {
    expect(unirNoms(['Été', 'été', 'E\u0301té'])).toEqual(['Été']);
  });
  it('reprend l’écriture déjà connue', () => {
    expect(unirNoms(['presse', 'neuf'], ecrituresDeNoms(['Presse', 'autre']))).toEqual(['Presse', 'neuf']);
  });
});
