import type { ElementPublic, ExportPublic } from '@console/noyau';
import { describe, expect, expectTypeOf, it } from 'vitest';
import type { z } from 'zod';
import { schemaElement, schemaExport } from '../src/lib/schema.ts';

const element: ElementPublic = {
  numero: 'A-01', type: 'conviction', titre: null, texte: 'Texte fictif.', date: '2026-03-01',
  lien: 'https://exemple.test/a', auteur: null, publics: ['medias'], supports: ['site'],
};
const exporte: ExportPublic = {
  format: 'export-public', version: 1, genereLe: '2027-01-05T09:00:00.000Z', elements: [element],
};
const avec = (changement: Record<string, unknown>) => ({ ...exporte, elements: [{ ...element, ...changement }] });

describe('schéma local', () => {
  it('a exactement les types du noyau', () => {
    // Vérifié par « pnpm types » : toute différence est une erreur.
    expectTypeOf<z.infer<typeof schemaExport>>().toEqualTypeOf<ExportPublic>();
    expectTypeOf<z.infer<typeof schemaElement>>().toEqualTypeOf<ElementPublic>();
    const clesElement: Record<keyof ElementPublic, true> = {
      numero: true, type: true, titre: true, texte: true, date: true, lien: true, auteur: true, publics: true, supports: true,
    };
    const clesExport: Record<keyof ExportPublic, true> = { format: true, version: true, genereLe: true, elements: true };
    expect(Object.keys(schemaElement.shape).sort()).toEqual(Object.keys(clesElement).sort());
    expect(Object.keys(schemaExport.shape).sort()).toEqual(Object.keys(clesExport).sort());
  });

  it('accepte un export correct', () => {
    expect(schemaExport.safeParse(exporte).success).toBe(true);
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
    expect(schemaExport.safeParse(valeur).success).toBe(false);
  });
});
