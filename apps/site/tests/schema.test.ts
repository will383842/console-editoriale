import { schemaExportPublic, type ElementPublic, type ExportPublic } from '@console/noyau';
import { describe, expect, it } from 'vitest';

const element: ElementPublic = {
  numero: 'A-01', type: 'conviction', titre: null, texte: 'Texte fictif.', date: '2026-03-01',
  lien: 'https://exemple.test/a', auteur: null, publics: ['medias'], supports: ['site'],
};
const exporte: ExportPublic = {
  format: 'export-public', version: 1, genereLe: '2027-01-05T09:00:00.000Z', elements: [element],
};
const avec = (changement: Record<string, unknown>) => ({ ...exporte, elements: [{ ...element, ...changement }] });

describe('schéma de l’export (celui du noyau)', () => {
  it('accepte un export correct', () => {
    expect(schemaExportPublic.safeParse(exporte).success).toBe(true);
  });

  it.each([
    ['champ en trop sur un élément', avec({ risque: 'secret' })],
    ['champ en trop à la racine', { ...exporte, reserve: [] }],
    ['lien javascript:', avec({ lien: 'javascript:alert(1)' })],
    ['lien data:', avec({ lien: 'data:text/html,x' })],
    ['lien relatif', avec({ lien: '/interne' })],
    ['date impossible', avec({ date: '2026-02-30' })],
    ['public inconnu', avec({ publics: ['tous'] })],
    ['champ absent', { ...exporte, elements: [{ numero: 'A' }] }],
    ['autre format', { ...exporte, format: 'export-complet' }],
    ['autre version', { ...exporte, version: 2 }],
  ])('refuse : %s', (_nom, valeur) => {
    expect(schemaExportPublic.safeParse(valeur).success).toBe(false);
  });
});
