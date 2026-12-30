/** Données d'essai fictives et générateurs pour les tests par propriétés. */
import type { Fiche, Usage, Version } from '@console/noyau';
import * as fc from 'fast-check';
import type { DonneesCompletes, EntreeJournal, TypeContenu } from '../src';

export const MAINTENANT = '2027-01-05T09:00:00.000Z';
export const octets = (texte: string): Uint8Array => new TextEncoder().encode(texte);
export const texteDe = (o: Uint8Array): string => new TextDecoder('utf-8', { ignoreBOM: true }).decode(o);

export function version(sur: Partial<Version> = {}): Version {
  return {
    numero: 1,
    textePublic: 'Camille Exemple dirige un atelier fictif.',
    creeeLe: MAINTENANT,
    creeePar: 'camille',
    valideeLe: null,
    valideePar: null,
    ...sur,
  };
}

export function fiche(sur: Partial<Fiche> = {}): Fiche {
  return {
    numero: 'A-01',
    type: 'histoire',
    titre: 'Titre de travail',
    titrePublic: null,
    resume: '',
    source: null,
    auteur: null,
    dateEvenement: null,
    lien: null,
    droits: { contenuDeTiers: false, titulaire: null, usagePermis: null, piece: null, finLe: null },
    personnes: [],
    publics: [],
    etiquettes: [],
    niveau: 'eteint',
    allumee: false,
    allumeeLe: null,
    eteinteLe: null,
    premiereConfirmationLe: null,
    dependances: [],
    reponsesRequises: [],
    signal: null,
    risque: null,
    supports: [],
    rappelLe: null,
    partageeAvecAssistant: false,
    archiveeLe: null,
    versions: [],
    ...sur,
  };
}

export function usage(sur: Partial<Usage> = {}): Usage {
  return {
    id: 'u-1',
    fiche: 'A-01',
    versionNumero: 1,
    support: 'site',
    lien: null,
    texteExact: 'Texte sorti.',
    sortiLe: '2027-01-06',
    retireLe: null,
    tiersNonMaitrise: false,
    ...sur,
  };
}

export const HISTOIRE: TypeContenu = { code: 'histoire', nom: 'Histoire', prefixe: 'HIS', ordre: 9, actif: true };

export function donnees(sur: Partial<DonneesCompletes> = {}): DonneesCompletes {
  return { exporteLe: MAINTENANT, fiches: [], usages: [], journal: [], types: [HISTOIRE], reglages: {}, ...sur };
}

// --- Générateurs -----------------------------------------------------------

export const instant = fc
  .date({ min: new Date('2000-01-01T00:00:00.000Z'), max: new Date('2100-01-01T00:00:00.000Z'), noInvalidDate: true })
  .map((d) => d.toISOString());
export const jour = instant.map((i) => i.slice(0, 10));
export const texte = fc.string({ unit: 'grapheme', maxLength: 40 });
export const requis = fc.string({ unit: 'grapheme', minLength: 1, maxLength: 20 }).filter((t) => t.trim() !== '');
const nul = <T>(a: fc.Arbitrary<T>) => fc.option(a, { nil: null });
export const lien = fc.webUrl({ withQueryParameters: true });
export const numero = fc.stringMatching(/^[A-Z]{1,4}-[0-9]{2,4}$/);
const noms = fc.uniqueArray(requis, { maxLength: 3, selector: (t) => t.toLowerCase() });

const versions = fc
  .array(
    fc.record({
      textePublic: texte,
      creeeLe: instant,
      creeePar: requis,
      valideeLe: nul(instant),
      valideePar: nul(requis),
    }),
    { maxLength: 3 },
  )
  .map((liste) => liste.map((v, i): Version => ({ numero: i + 1, ...v })));

export const ficheAleatoire: fc.Arbitrary<Fiche> = fc.record({
  numero,
  type: fc.constant('histoire'),
  titre: requis,
  titrePublic: nul(texte),
  resume: texte,
  source: nul(texte),
  auteur: nul(texte),
  dateEvenement: nul(jour),
  lien: nul(lien),
  droits: fc.record({
    contenuDeTiers: fc.boolean(),
    titulaire: nul(texte),
    usagePermis: nul(texte),
    piece: nul(texte),
    finLe: nul(jour),
  }),
  personnes: fc.array(fc.record({ nom: requis, accordEcrit: fc.boolean(), piece: nul(texte) }), { maxLength: 2 }),
  publics: fc.subarray(['medias', 'dirigeants', 'grand_public'] as Fiche['publics']),
  etiquettes: noms,
  niveau: fc.constantFrom('ouvert', 'eteint', 'plus_tard', 'jamais') as fc.Arbitrary<Fiche['niveau']>,
  allumee: fc.boolean(),
  allumeeLe: nul(instant),
  eteinteLe: nul(instant),
  premiereConfirmationLe: nul(instant),
  dependances: fc.uniqueArray(numero, { maxLength: 3 }),
  reponsesRequises: fc.uniqueArray(numero, { maxLength: 3 }),
  signal: nul(texte),
  risque: nul(texte),
  supports: noms,
  rappelLe: nul(jour),
  partageeAvecAssistant: fc.boolean(),
  archiveeLe: nul(instant),
  versions,
});

export const fichesAleatoires = fc.uniqueArray(ficheAleatoire, { maxLength: 4, selector: (f) => f.numero });

/** JSON libre, sans les clés refusées ni le zéro négatif (JSON ne le garde pas). */
const jsonLibre = fc
  .jsonValue({ maxDepth: 2 })
  .map((v) => JSON.parse(JSON.stringify(v)) as unknown)
  .filter((v) => !/"(__proto__|constructor|prototype)":|secret|jeton|token|totp|phrase|password|secours/i.test(JSON.stringify(v)));

const journalAleatoire = fc.uniqueArray(
  fc.record({
    id: fc.integer({ min: 1, max: 1_000_000 }),
    le: instant,
    compteId: nul(requis),
    auteur: requis,
    action: requis,
    cible: nul(requis),
    details: nul(fc.dictionary(fc.stringMatching(/^[a-z]{1,8}$/), jsonLibre, { maxKeys: 3 })),
  }) as fc.Arbitrary<EntreeJournal>,
  { maxLength: 3, selector: (j) => j.id },
);

export const donneesAleatoires: fc.Arbitrary<DonneesCompletes> = fc
  .record({
    exporteLe: instant,
    fiches: fichesAleatoires,
    journal: journalAleatoire,
    reglages: fc.dictionary(fc.stringMatching(/^reglage\.[a-z]{1,8}$/), jsonLibre, { maxKeys: 3 }),
    ids: fc.uniqueArray(fc.uuid(), { maxLength: 3 }),
    sortiLe: jour,
  })
  .map(({ ids, sortiLe, ...d }) => {
    const avecTexte = d.fiches.filter((f) => f.versions.length > 0);
    const usages = avecTexte.length
      ? ids.map((id, i) => usage({ id, sortiLe, fiche: avecTexte[i % avecTexte.length]!.numero }))
      : [];
    return { ...d, usages, types: [HISTOIRE] };
  });
