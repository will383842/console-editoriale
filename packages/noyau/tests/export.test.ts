import { describe, expect, it } from 'vitest';
import { construireExport, exportables, schemaExportPublic } from '../src/index';
import type { Fiche } from '../src/index';
import { MAINTENANT, allumee, enAttente, fiche, geler, version } from './aides';

const numeros = (toutes: Fiche[]) => exportables(toutes, MAINTENANT).map((f) => f.numero);
const premier = (f: Fiche) => construireExport([f], MAINTENANT).elements[0];

describe('fiches exportables', () => {
  it.each([
    ['éteinte', fiche()],
    ['non validée', allumee({ versions: [enAttente(1)] })],
    ['archivée', allumee({ archiveeLe: MAINTENANT })],
    ['de niveau jamais', allumee({ niveau: 'jamais' })],
    ['aux droits expirés', allumee({ droits: { contenuDeTiers: false, titulaire: null, usagePermis: null, piece: null, finLe: '2027-03-09' } })],
    ['de tiers sans droits', allumee({ droits: { contenuDeTiers: true, titulaire: null, usagePermis: null, piece: null, finLe: null } })],
    ['citant sans accord', allumee({ personnes: [{ nom: 'Camille Exemple', accordEcrit: false, piece: null }] })],
    ['sans réponse validée', allumee({ reponsesRequises: ['R'] })],
    ['à dépendance absente', allumee({ dependances: ['Z'] })],
  ])('jamais une fiche %s', (_nom, f) => {
    expect(numeros([f])).toEqual([]);
  });

  it('retire en cascade ce qui dépend d’une fiche éteinte', () => {
    const toutes = [
      fiche({ numero: 'A' }),
      allumee({ numero: 'B', dependances: ['A'] }),
      allumee({ numero: 'C', dependances: ['B'] }),
      allumee({ numero: 'D' }),
    ];
    expect(numeros(toutes)).toEqual(['D']);
    expect(numeros([allumee({ numero: 'A' }), ...toutes.slice(1)])).toEqual(['A', 'B', 'C', 'D']);
  });

  it('garde un cycle allumé, et le retire entier s’il casse', () => {
    const cycle = [allumee({ numero: 'A', dependances: ['B'] }), allumee({ numero: 'B', dependances: ['A'] })];
    expect(numeros(cycle)).toEqual(['A', 'B']);
    expect(numeros([cycle[0]!, fiche({ numero: 'B', dependances: ['A'] })])).toEqual([]);
  });
});

describe('export public', () => {
  it('sort exactement la liste blanche, avec la version validée', () => {
    const f = geler(allumee({
      versions: [version(), enAttente(2)], risque: 'RISQUE-SECRET', signal: 'SIGNAL-SECRET', auteur: 'Camille Exemple',
    }));
    const e = construireExport([f, fiche({ numero: 'CACHEE', titre: 'TITRE-CACHE' })], MAINTENANT);
    expect(e).toEqual({
      format: 'export-public', version: 1, genereLe: MAINTENANT,
      elements: [{
        numero: 'A-01', type: 'conviction', titre: 'Titre public', texte: 'Texte validé.', date: '2026-03-01',
        lien: 'https://exemple.test/a', auteur: 'Camille Exemple', publics: ['medias'], supports: ['site'],
      }],
    });
    expect(JSON.stringify(e)).not.toMatch(/SECRET|secret|réserve|attente|CACHE/);
    e.elements[0]!.supports.push('autre');
    expect(f.supports).toEqual(['site']);
  });

  it('ne montre jamais le titre de travail', () => {
    expect(premier(allumee({ titrePublic: null }))?.titre).toBeNull();
    expect(premier(allumee({ titrePublic: '   ' }))?.titre).toBeNull();
  });

  it.each([
    'javascript:alert(1)', 'data:text/html,x', 'ftp://exemple.test/a', 'file:///x', '/interne', 'exemple.test',
    'http:interne', 'https://', ' javascript:alert(1)', 'https://exemple.test/a\nb', 'https://nom:passe@exemple.test/',
  ])('n’exporte pas le lien %j', (lien) => {
    expect(premier(allumee({ lien }))?.lien).toBeNull();
  });

  it.each(['http://exemple.test/a', 'HTTPS://exemple.test/a?b=1#c'])('garde le lien %s', (lien) => {
    expect(premier(allumee({ lien }))?.lien).toBe(lien);
  });

  it('écarte une date d’événement illisible', () => {
    expect(premier(allumee({ dateEvenement: '2026-02-30' }))?.date).toBeNull();
  });

  it('a un ordre stable', () => {
    const toutes = [allumee({ numero: 'B', publics: ['grand_public', 'medias', 'medias'] }), allumee({ numero: 'A' })];
    const e = construireExport(toutes, MAINTENANT);
    expect(e).toEqual(construireExport([...toutes].reverse(), MAINTENANT));
    expect(e.elements.map((x) => x.numero)).toEqual(['A', 'B']);
    expect(e.elements[1]?.publics).toEqual(['medias', 'grand_public']);
  });

  it('respecte le schéma strict', () => {
    const e = construireExport([allumee()], MAINTENANT);
    expect(schemaExportPublic.parse(e)).toEqual(e);
    const avec = (changement: object) => ({ ...e, elements: [{ ...e.elements[0], ...changement }] });
    expect(schemaExportPublic.safeParse(avec({ risque: 'x' })).success).toBe(false);
    expect(schemaExportPublic.safeParse({ ...e, reserve: [] }).success).toBe(false);
    expect(schemaExportPublic.safeParse(avec({ lien: 'javascript:alert(1)' })).success).toBe(false);
    expect(schemaExportPublic.safeParse(avec({ date: '2026-02-30' })).success).toBe(false);
  });
});
