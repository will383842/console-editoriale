import { expect, it } from 'vitest';
import { iconeType, rangTypeAjoute } from '../src/composants/Icone';

it('garde l’icône des types d’origine', () => {
  expect(iconeType('video')).toBe('video');
  expect(rangTypeAjoute('video')).toBeNull();
  expect(iconeType('autre')).toBe('autre');
});

it('donne à un type ajouté une icône à lui, toujours la même', () => {
  for (const code of ['element', 'parcours', 'livre', 'été', '']) {
    expect(iconeType(code)).not.toBe('autre');
    expect(iconeType(code)).toBe(iconeType(code));
  }
  expect(iconeType('element')).not.toBe(iconeType('parcours'));
});
