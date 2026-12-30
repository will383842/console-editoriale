import * as fc from 'fast-check';
import { describe, expect, it } from 'vitest';
import { ErreurDonnees, LIMITES, ecrireExportComplet, lireExportComplet, type DonneesCompletes } from '../src';
import { donnees, donneesAleatoires, fiche, octets, texteDe, usage, version } from './aides';

const trier = <T>(liste: T[], cle: (t: T) => string | number) =>
  [...liste].sort((a, b) => (cle(a) < cle(b) ? -1 : cle(a) > cle(b) ? 1 : 0));

const enOrdre = (d: DonneesCompletes): DonneesCompletes => ({
  ...d,
  fiches: trier(d.fiches, (f) => f.numero),
  usages: trier(d.usages, (u) => `${u.fiche}\u0000${u.id}`),
  journal: trier(d.journal, (j) => j.id),
});

const lu = (o: Uint8Array) => {
  const r = lireExportComplet(o);
  if (!r.ok) throw new Error(JSON.stringify(r.erreurs));
  return r.valeur;
};

const brut = (sur: Record<string, unknown> = {}) =>
  JSON.stringify({ format: 'export-complet', version: 1, ...donnees(), ...sur });

const erreursDe = (contenu: string) => {
  const r = lireExportComplet(octets(contenu));
  expect(r.ok).toBe(false);
  return r.ok ? [] : r.erreurs;
};

describe('aller-retour', () => {
  it('ne perd rien (propriété)', async () => {
    await fc.assert(
      fc.property(donneesAleatoires, (d) => {
        const ecrit = ecrireExportComplet(d);
        const relu = lu(ecrit);
        expect(relu).toEqual(enOrdre(d));
        expect(texteDe(ecrireExportComplet(relu))).toBe(texteDe(ecrit));
      }),
      { numRuns: 100 },
    );
  });

  it('écrit dans le même ordre quel que soit l’ordre reçu', () => {
    const a = fiche({ numero: 'A-01', versions: [version(), version({ numero: 2 })] });
    const b = fiche({ numero: 'B-01' });
    const droit = donnees({ fiches: [a, b], reglages: { x: { b: 1, a: 2 }, a: 1 } });
    const melange = donnees({
      fiches: [{ ...b }, Object.fromEntries(Object.entries(a).reverse()) as never],
      reglages: { a: 1, x: { a: 2, b: 1 } },
    });
    melange.fiches[1] = { ...melange.fiches[1]!, versions: [...a.versions].reverse() };
    expect(texteDe(ecrireExportComplet(melange))).toBe(texteDe(ecrireExportComplet(droit)));
  });

  it('annonce son format et sa version', () => {
    const json = JSON.parse(texteDe(ecrireExportComplet(donnees()))) as Record<string, unknown>;
    expect(json).toMatchObject({ format: 'export-complet', version: 1 });
  });
});

describe('aucun secret', () => {
  it.each(['motDePasse', 'mot_de_passe', 'totp_secret', 'codes_secours', 'sessions', 'jeton', 'password'])(
    'refuse d’écrire la clé %s dans un réglage ou le journal',
    (cle) => {
      expect(() => ecrireExportComplet(donnees({ reglages: { [cle]: 'x' } }))).toThrow(ErreurDonnees);
      expect(() => ecrireExportComplet(donnees({ reglages: { securite: [{ [cle]: 'x' }] } }))).toThrow(ErreurDonnees);
      const journal = [
        { id: 1, le: '2027-01-05T09:00:00.000Z', compteId: null, auteur: 'a', action: 'b', cible: null, details: { [cle]: 'x' } },
      ];
      expect(() => ecrireExportComplet(donnees({ journal }))).toThrow(ErreurDonnees);
      expect(lireExportComplet(octets(brut({ reglages: { [cle]: 'x' } }))).ok).toBe(false);
    },
  );

  it('refuse tout champ en plus, comme des comptes glissés dans les données', () => {
    const avecComptes = { ...donnees(), comptes: [{ motDePasse: 'x' }] } as DonneesCompletes;
    expect(() => ecrireExportComplet(avecComptes)).toThrow(ErreurDonnees);
    const ficheEnTrop = { ...fiche(), motDePasse: 'x' };
    expect(() => ecrireExportComplet(donnees({ fiches: [ficheEnTrop] }))).toThrow(ErreurDonnees);
    expect(erreursDe(brut({ sessions: [] })).length).toBeGreaterThan(0);
  });
});

describe('fichiers hostiles', () => {
  it.each([
    ['vide', ''],
    ['pas du JSON', '{oups'],
    ['autre format', brut({ format: 'export-public' })],
    ['version future', brut({ version: 2 })],
    ['__proto__', brut().replace('"reglages":{}', '"reglages":{"__proto__":{"admin":true}}')],
    ['constructor', brut({ reglages: { a: { constructor: 1 } } })],
    ['imbrication sans fin', brut().replace('"reglages":{}', `"reglages":{"a":${'['.repeat(100_000)}${']'.repeat(100_000)}}`)],
    ['nombre infini', brut().replace('"reglages":{}', '"reglages":{"a":1e999}')],
  ])('refuse : %s', (_nom, contenu) => {
    expect(erreursDe(contenu).length).toBeGreaterThan(0);
    expect(({} as { admin?: boolean }).admin).toBeUndefined();
  });

  it('refuse des octets qui ne sont pas de l’UTF-8', () => {
    expect(lireExportComplet(new Uint8Array([0xff, 0xfe, 0x00])).ok).toBe(false);
  });

  it('refuse un fichier trop gros sans le lire', () => {
    expect(lireExportComplet(new Uint8Array(LIMITES.octets + 1)).ok).toBe(false);
  });

  it('refuse trop de versions', () => {
    const versions = Array.from({ length: LIMITES.versions + 1 }, (_, i) => version({ numero: i + 1 }));
    expect(erreursDe(brut({ fiches: [fiche({ versions })] })).length).toBeGreaterThan(0);
  });

  it('dit l’endroit d’une erreur', () => {
    const erreurs = erreursDe(brut({ fiches: [fiche({ lien: 'javascript:alert(1)' })] }));
    expect(erreurs[0]!.endroit).toBe('fiches[0].lien');
  });

  it.each([
    ['numéro en double', { fiches: [fiche(), fiche()] }],
    ['version en double', { fiches: [fiche({ versions: [version(), version()] })] }],
    ['usage d’une fiche absente', { usages: [usage({ fiche: 'Z-99' })] }],
    ['usage d’une version absente', { fiches: [fiche()], usages: [usage()] }],
    ['usage en double', { fiches: [fiche({ versions: [version()] })], usages: [usage(), usage()] }],
    ['type absent', { fiches: [fiche({ type: 'inconnu' })] }],
  ])('refuse : %s', (_nom, sur) => {
    expect(erreursDe(brut(sur)).length).toBeGreaterThan(0);
    expect(() => ecrireExportComplet(donnees(sur))).toThrow(ErreurDonnees);
  });

  it('ne casse jamais sur des octets au hasard (propriété)', async () => {
    await fc.assert(fc.property(fc.uint8Array({ maxLength: 200 }), (o) => !lireExportComplet(o).ok));
  });

  it('garde une dépendance vers une fiche absente : la console l’autorise', () => {
    const d = donnees({ fiches: [fiche({ dependances: ['Z-99'] })] });
    expect(lu(ecrireExportComplet(d))).toEqual(d);
  });
});
