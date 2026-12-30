import { readFileSync } from 'node:fs';
import type { Fiche } from '@console/noyau';
import * as fc from 'fast-check';
import { describe, expect, it } from 'vitest';
import { LIMITES, analyserImport, ecrireExportComplet, preparerImport, type Existant, type OptionsImport } from '../src';
import { HISTOIRE, MAINTENANT, donnees, donneesAleatoires, fiche, octets, usage, version } from './aides';

const V4 = new Uint8Array(readFileSync(new URL('../../../docs/exemples/activation-v4.json', import.meta.url)));
const OPTIONS: OptionsImport = { maintenant: MAINTENANT, auteur: 'camille', typeParDefaut: 'histoire' };
const base = (fiches: Fiche[] = [], sur: Partial<Existant> = {}): Existant => ({ fiches, types: [HISTOIRE], ...sur });
const complet = (fiches: Fiche[], sur: Parameters<typeof donnees>[0] = {}) =>
  ecrireExportComplet(donnees({ fiches, ...sur }));
const v4 = (...elements: Record<string, unknown>[]) =>
  octets(JSON.stringify({ version: 4, elements: elements.map((e) => ({ niveau: 'ouvert', titre: 'T', ...e })) }));

const validee = version({ valideeLe: MAINTENANT, valideePar: 'camille' });
const allumee = fiche({
  allumee: true,
  allumeeLe: MAINTENANT,
  premiereConfirmationLe: MAINTENANT,
  niveau: 'ouvert',
  versions: [validee],
});

describe('un import n’allume rien', () => {
  it('éteint tout ce qui arrive, et l’aperçu le dit', () => {
    const r = preparerImport(complet([allumee]), base(), { ...OPTIONS, garderValidations: true });
    expect(r.fiches[0]!.fiche).toMatchObject({
      allumee: false,
      allumeeLe: null,
      eteinteLe: null,
      premiereConfirmationLe: null,
    });
    expect(r.apercu.avertissements.join(' ')).toMatch(/A-01.*éteinte/);
  });

  it('n’allume rien, quel que soit le fichier (propriété)', async () => {
    await fc.assert(
      fc.property(donneesAleatoires, fc.boolean(), (d, garder) => {
        const octetsComplets = ecrireExportComplet(d);
        const numeros = d.fiches.map((f) => f.numero);
        for (const existant of [base(), base(d.fiches.map((f) => ({ ...f, titre: 'Autre', allumee: true })))]) {
          const r = preparerImport(octetsComplets, existant, { ...OPTIONS, garderValidations: garder, remplacer: numeros });
          for (const { fiche: f } of r.fiches) {
            expect(f.allumee).toBe(false);
            expect(f.premiereConfirmationLe).toBeNull();
          }
        }
      }),
      { numRuns: 50 },
    );
  });

  it('ne garde une validation que si on le demande', () => {
    const sans = preparerImport(complet([allumee]), base(), OPTIONS);
    expect(sans.fiches[0]!.fiche.versions[0]).toMatchObject({ valideeLe: null, valideePar: null });
    expect(sans.apercu.avertissements.join(' ')).toMatch(/validation/);
    const avec = preparerImport(complet([allumee]), base(), { ...OPTIONS, garderValidations: true });
    expect(avec.fiches[0]!.fiche.versions[0]).toEqual(validee);
  });
});

describe('numéros déjà présents', () => {
  const existante = fiche({ titre: 'Ancien', allumee: true, niveau: 'ouvert', versions: [validee] });
  const arrivee = fiche({ titre: 'Nouveau', niveau: 'ouvert', versions: [version({ textePublic: 'Autre texte.' })] });

  it('montre les différences champ par champ et n’écrit rien sans choix', () => {
    const existant = base([existante]);
    const copie = structuredClone(existant);
    const octetsFichier = complet([arrivee]);
    const apercu = analyserImport(octetsFichier, existant, OPTIONS);
    expect(apercu.nouvelles).toEqual([]);
    expect(apercu.presentes[0]).toMatchObject({ numero: 'A-01', remplacer: false });
    expect(apercu.presentes[0]!.differences).toContainEqual({ champ: 'titre', avant: 'Ancien', apres: 'Nouveau' });
    expect(apercu.presentes[0]!.differences).toContainEqual({ champ: 'allumee', avant: true, apres: false });
    expect(preparerImport(octetsFichier, existant, OPTIONS).fiches).toEqual([]);
    expect(existant).toEqual(copie);
  });

  it('remplace seulement les fiches choisies, sans toucher aux versions figées', () => {
    const autre = fiche({ numero: 'B-01', titre: 'Ancien' });
    const r = preparerImport(complet([arrivee, { ...autre, titre: 'Nouveau' }]), base([existante, autre]), {
      ...OPTIONS,
      remplacer: ['A-01'],
    });
    expect(r.fiches).toHaveLength(1);
    const { action, fiche: ecrite } = r.fiches[0]!;
    expect(action).toBe('remplacer');
    expect(ecrite).toMatchObject({ numero: 'A-01', titre: 'Nouveau', allumee: false, eteinteLe: MAINTENANT });
    expect(ecrite.versions).toEqual([validee, version({ numero: 2, textePublic: 'Autre texte.' })]);
  });

  it('n’écrit rien pour une fiche identique, même allumée et choisie', () => {
    const r = preparerImport(complet([allumee]), base([allumee]), {
      ...OPTIONS,
      garderValidations: true,
      remplacer: ['A-01'],
    });
    expect(r.fiches).toEqual([]);
    expect(r.apercu.presentes[0]!.differences).toEqual([]);
  });

  it('retrouve toutes les fiches identiques après un aller-retour (propriété)', async () => {
    await fc.assert(
      fc.property(donneesAleatoires, (d) => {
        const apercu = analyserImport(ecrireExportComplet(d), base(d.fiches), OPTIONS);
        expect(apercu.presentes.flatMap((p) => p.differences)).toEqual([]);
        expect(apercu.nouvelles).toEqual([]);
      }),
      { numRuns: 50 },
    );
  });
});

describe('export complet importé sur une base vide', () => {
  it('rend les fiches, usages, journal, types et réglages', () => {
    const journal = [
      { id: 1, le: MAINTENANT, compteId: null, auteur: 'camille', action: 'creation', cible: 'A-01', details: null },
    ];
    const fichier = complet([fiche({ versions: [version()] })], {
      usages: [usage()],
      journal,
      reglages: { 'site.nom': 'Camille Exemple' },
    });
    const r = preparerImport(fichier, base([], { types: [] }), OPTIONS);
    expect(r.apercu.erreurs).toEqual([]);
    expect(r.fiches.map((f) => f.action)).toEqual(['creer']);
    expect(r.types).toEqual([HISTOIRE]);
    expect(r.usages).toEqual([usage()]);
    expect(r.journal).toEqual(journal);
    expect(r.reglages).toEqual({ 'site.nom': 'Camille Exemple' });
  });

  it('suit la version quand elle change de numéro, et ne double pas un usage', () => {
    const existante = fiche({ versions: [version({ textePublic: 'Texte local.' })] });
    const fichier = complet([fiche({ versions: [version()] })], { usages: [usage()] });
    const r = preparerImport(fichier, base([existante]), { ...OPTIONS, remplacer: ['A-01'] });
    expect(r.usages).toEqual([usage({ versionNumero: 2 })]);
    const dejaLa = base([r.fiches[0]!.fiche], { usages: r.usages });
    expect(preparerImport(fichier, dejaLa, OPTIONS).usages).toEqual([]);
  });

  it('n’ajoute pas l’usage d’une fiche qu’on garde telle quelle', () => {
    const fichier = complet([fiche({ titre: 'Autre', versions: [version()] })], { usages: [usage()] });
    expect(preparerImport(fichier, base([fiche({ versions: [version()] })]), OPTIONS).usages).toEqual([]);
  });

  it('refuse un type dont le préfixe est déjà pris', () => {
    const r = preparerImport(
      complet([fiche({ type: 'recit' })], { types: [{ ...HISTOIRE, code: 'recit' }] }),
      base(),
      OPTIONS,
    );
    expect(r.fiches).toEqual([]);
    expect(r.types).toEqual([]);
    expect(r.apercu.erreurs.length).toBeGreaterThan(0);
  });
});

describe('relecture du code', () => {
  it('garde deux versions au même texte sur une fiche nouvelle', () => {
    const versions = [version(), version({ numero: 2 })];
    const r = preparerImport(complet([fiche({ versions })]), base(), OPTIONS);
    expect(r.fiches[0]!.fiche.versions).toEqual(versions);
  });

  it('écarte vite une longue chaîne de références, dans n’importe quel ordre', () => {
    const chaine = Array.from({ length: 20_000 }, (_, i) => ({ id: `A-${i}`, depend_de: [`A-${i + 1}`] }));
    const debut = performance.now();
    const r = preparerImport(v4(...chaine), base(), { ...OPTIONS, remplacer: chaine.map((c) => c.id) });
    expect(r.fiches).toEqual([]);
    expect(performance.now() - debut).toBeLessThan(10_000);
  });
});

describe('références à des fiches absentes', () => {
  it('écarte la fiche, et celles qui en dépendent, en disant où', () => {
    const r = preparerImport(
      v4({ id: 'A-01', depend_de: ['Z-99'] }, { id: 'B-01', depend_de: ['A-01'] }, { id: 'C-01' }),
      base(),
      OPTIONS,
    );
    expect(r.fiches.map((f) => f.fiche.numero)).toEqual(['C-01']);
    expect(r.apercu.erreurs.map((e) => e.endroit)).toEqual(['elements[0]', 'elements[1]']);
  });

  it('accepte une référence vers une fiche déjà en base', () => {
    const r = preparerImport(v4({ id: 'B-01', reponses_requises: ['A-01'] }), base([fiche()]), OPTIONS);
    expect(r.apercu.erreurs).toEqual([]);
  });

  it('ne reproche pas à une fiche une référence qu’elle avait déjà', () => {
    const existante = fiche({ dependances: ['Z-99'] });
    expect(analyserImport(complet([existante]), base([existante]), OPTIONS).erreurs).toEqual([]);
  });
});

describe('activation v4', () => {
  it('reprend les champs prévus de l’exemple', () => {
    const r = preparerImport(V4, base(), OPTIONS);
    expect(r.apercu.format).toBe('activation-v4');
    expect(r.apercu.erreurs).toEqual([]);
    expect(r.fiches.map((f) => f.fiche.numero)).toEqual(['A-01', 'A-06', 'B-01', 'C-02', 'D-01']);
    expect(r.fiches[0]!.fiche).toMatchObject({
      type: 'histoire',
      titre: 'Élément fictif A-01',
      titrePublic: null,
      niveau: 'ouvert',
      supports: ['site', 'presse'],
      signal: 'Accord sur les mots',
      resume: 'Moment : Lancement',
      allumee: false,
    });
    expect(r.fiches[0]!.fiche.versions).toEqual([version({ creeePar: 'camille' })]);
    expect(r.fiches[2]!.fiche).toMatchObject({ dependances: ['A-01'], reponsesRequises: ['C-02'] });
    expect(r.fiches[4]!.fiche.versions).toEqual([]);
  });

  it('garde « valide » seulement si on le demande', () => {
    const r = preparerImport(V4, base(), { ...OPTIONS, garderValidations: true });
    expect(r.fiches[0]!.fiche.versions[0]).toMatchObject({ valideeLe: MAINTENANT, valideePar: 'camille' });
  });

  it('signale les champs non repris et les champs inconnus', () => {
    const apercu = analyserImport(v4({ id: 'A-01', surprise: 'x', reponse_validee: true, socle: [] }), base(), OPTIONS);
    expect(apercu.champsIgnores).toContainEqual({ endroit: 'elements[0]', champ: 'surprise', valeur: '"x"' });
    expect(apercu.champsIgnores).toContainEqual({ endroit: 'elements[0]', champ: 'reponse_validee', valeur: 'true' });
    expect(apercu.champsIgnores.map((c) => c.champ)).not.toContain('socle');
  });

  it('dit l’endroit d’une erreur et garde les bonnes lignes', () => {
    const r = preparerImport(v4({ id: 'A-01', niveau: 'bientot' }, { id: 'B-01' }, { titre: 'sans id' }), base(), OPTIONS);
    expect(r.fiches.map((f) => f.fiche.numero)).toEqual(['B-01']);
    expect(r.apercu.erreurs.map((e) => e.endroit)).toEqual(['elements[0].niveau', 'elements[2].id']);
  });

  it('demande un type', () => {
    const r = preparerImport(V4, base(), { maintenant: MAINTENANT, auteur: 'camille' });
    expect(r.fiches).toEqual([]);
    expect(r.apercu.erreurs.length).toBeGreaterThan(0);
  });

  it('un champ absent du fichier n’efface rien sur la fiche remplacée', () => {
    const existante = fiche({ dependances: ['B-01'], reponsesRequises: ['B-01'], supports: ['site'], signal: 'Un signal' });
    const r = preparerImport(v4({ id: 'A-01', titre: 'Nouveau' }), base([existante, fiche({ numero: 'B-01' })]), {
      ...OPTIONS,
      remplacer: ['A-01'],
    });
    expect(r.fiches[0]!.fiche).toMatchObject({
      titre: 'Nouveau', dependances: ['B-01'], reponsesRequises: ['B-01'], supports: ['site'], signal: 'Un signal',
    });
  });

  it('au remplacement, ne touche qu’aux champs du fichier', () => {
    const existante = fiche({ resume: 'À garder', risque: 'À garder', etiquettes: ['presse'] });
    const r = preparerImport(v4({ id: 'A-01', titre: 'Nouveau', moment: 'Plus tard' }), base([existante]), {
      ...OPTIONS,
      remplacer: ['A-01'],
    });
    expect(r.fiches[0]!.fiche).toMatchObject({ titre: 'Nouveau', resume: 'À garder', risque: 'À garder', etiquettes: ['presse'] });
  });
});

describe('fichiers hostiles', () => {
  it('écarte les numéros en double', () => {
    const r = preparerImport(v4({ id: 'A-01' }, { id: 'A-01' }), base(), OPTIONS);
    expect(r.fiches).toEqual([]);
    expect(r.apercu.erreurs).toHaveLength(2);
  });

  it.each([
    ['__proto__', '{"version":4,"elements":[{"id":"A-01","__proto__":{"admin":true}}]}'],
    ['format inconnu', '{"format":"autre"}'],
    ['JSON cassé', '{"version":4,'],
    ['élément qui n’est pas un objet', '{"version":4,"elements":[null]}'],
    ['rien', ''],
  ])('refuse : %s', (_nom, contenu) => {
    const r = preparerImport(octets(contenu), base(), OPTIONS);
    expect(r.fiches).toEqual([]);
    expect(r.apercu.erreurs.length).toBeGreaterThan(0);
  });

  it('refuse trop d’éléments', () => {
    const trop = octets(`{"version":4,"elements":[${'0,'.repeat(LIMITES.fiches)}0]}`);
    expect(analyserImport(trop, base(), OPTIONS).erreurs).toHaveLength(1);
  });

  it('ne lève jamais d’exception (propriété)', async () => {
    await fc.assert(
      fc.property(fc.oneof(fc.string(), fc.json()), (t) => {
        expect(() => preparerImport(octets(t), base(), OPTIONS)).not.toThrow();
      }),
    );
  });
});
