/**
 * Import : un aperçu, puis les fiches à écrire. Rien n'est écrit ici.
 * Un import n'allume jamais rien.
 */
import { ecrituresDeNoms, unirNoms, type Fiche, type Instant, type Usage, type Version } from '@console/noyau';
import type { ImageFichier } from './complet';
import { borner, endroit, enFrancais, type Erreur } from './erreurs';
import { LIMITES } from './limites';
import * as schemas from './schemas';
import type { EntreeJournal, TypeContenu } from './schemas';
import { ignorer, lireSource, type ChampIgnore, type Entree, type FormatImport, type Source } from './sources';

export interface Existant {
  fiches: Fiche[];
  types: TypeContenu[];
  usages?: Usage[];
}
export interface OptionsImport {
  maintenant: Instant;
  /** Nom porté par les versions créées. */
  auteur: string;
  /** Type des fiches nouvelles quand le fichier n'en donne pas. */
  typeParDefaut?: string;
  /** Faux par défaut : les mots arrivent à valider. */
  garderValidations?: boolean;
  /** Numéros déjà présents à remplacer. Choix fiche par fiche. */
  remplacer?: string[];
  /**
   * Pour chaque empreinte du fichier : celle de l'image une fois réencodée, ou la raison du refus.
   * Absent : les empreintes sont reprises telles quelles.
   */
  images?: ReadonlyMap<string, { empreinte: string } | { erreur: string }>;
}
export interface Difference {
  champ: string;
  avant: unknown;
  apres: unknown;
}
export interface Apercu {
  format: FormatImport | null;
  nouvelles: { numero: string; titre: string; type: string }[];
  /** Déjà présentes. Sans différence : rien à écrire. */
  presentes: { numero: string; titre: string; differences: Difference[]; remplacer: boolean }[];
  erreurs: Erreur[];
  avertissements: string[];
  champsIgnores: ChampIgnore[];
  /** Nombre d'images différentes citées par les fiches à écrire. */
  images: number;
}
export interface Preparation {
  apercu: Apercu;
  fiches: { action: 'creer' | 'remplacer'; fiche: Fiche }[];
  types: TypeContenu[];
  usages: Usage[];
  /** Export complet seulement, tels quels : à vous de décider quoi en faire. */
  journal: EntreeJournal[];
  reglages: Record<string, unknown>;
  /** Empreintes citées par les fiches à écrire. */
  images: string[];
}

/** Les images d'un export complet, pour les contrôler avant l'aperçu. Autre format : aucune. */
export function imagesDuFichier(octets: Uint8Array): ImageFichier[] {
  const lu = lireSource(octets, { maintenant: new Date(0).toISOString(), auteur: '-' });
  return lu.ok ? lu.valeur.images : [];
}

const vierge = (numero: string): Fiche => ({
  numero,
  type: '',
  titre: '',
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
});

/** Comparaison qui ne dépend pas de l'ordre des clés. */
function empreinte(v: unknown): string {
  return JSON.stringify(v, (_cle, x: unknown) =>
    typeof x === 'object' && x !== null && !Array.isArray(x)
      ? Object.fromEntries(Object.entries(x).sort(([a], [b]) => (a < b ? -1 : 1)))
      : x,
  );
}

/**
 * Ajoute les textes du fichier sans jamais retirer ni réécrire une version présente.
 * `suivi` : numéro dans le fichier → numéro après écriture.
 */
function fusionner(presentes: Version[], arrivees: Version[], garder: boolean, avecImages: boolean) {
  const versions = [...presentes];
  const suivi = new Map<number, number>();
  for (const arrivee of [...arrivees].sort((a, b) => a.numero - b.numero)) {
    const derniere = versions.reduce<Version | undefined>((m, v) => (!m || v.numero > m.numero ? v : m), undefined);
    const pareille = (v: Version) =>
      v.textePublic === arrivee.textePublic && (!avecImages || (v.image ?? null) === (arrivee.image ?? null));
    const meme =
      presentes.find((v) => v.numero === arrivee.numero && pareille(v)) ??
      (derniere && pareille(derniere) ? derniere : undefined);
    const valideeLe = garder ? arrivee.valideeLe : null;
    const valideePar = garder ? arrivee.valideePar : null;
    if (meme) {
      suivi.set(arrivee.numero, meme.numero);
      if (valideeLe && !meme.valideeLe) versions[versions.indexOf(meme)] = { ...meme, valideeLe, valideePar };
      continue;
    }
    const plusHaut = derniere?.numero ?? 0;
    const numero = arrivee.numero > plusHaut ? arrivee.numero : plusHaut + 1;
    suivi.set(arrivee.numero, numero);
    // Un tableau ou un fichier d'activation ne parle pas d'images : l'image en place est gardée.
    const gardee = !avecImages && derniere?.image ? { image: derniere.image } : {};
    versions.push({ ...arrivee, ...gardee, numero, valideeLe, valideePar });
  }
  return { versions, suivi };
}

/** Fiche nouvelle : les versions sont reprises telles quelles. Un texte sans numéro devient la version 1. */
function reprendre(arrivees: Version[], garder: boolean) {
  const versions = arrivees.map((v) => ({
    ...v,
    numero: v.numero || 1,
    valideeLe: garder ? v.valideeLe : null,
    valideePar: garder ? v.valideePar : null,
  }));
  return { versions, suivi: new Map(versions.map((v) => [v.numero, v.numero])) };
}

interface Candidate {
  entree: Entree;
  avant: Fiche | undefined;
  apres: Fiche;
  differences: Difference[];
  suivi: Map<number, number>;
}

/** Les étiquettes et supports déjà dans la base : leur écriture est reprise. */
interface NomsConnus {
  etiquettes: Map<string, string>;
  supports: Map<string, string>;
}

function candidate(
  entree: Entree, avant: Fiche | undefined, garder: boolean, connus: NomsConnus, avecImages: boolean,
): Candidate {
  const base = avant ?? vierge(entree.numero);
  const { droits, ...champs } = { ...(avant ? {} : entree.defauts), ...entree.champs };
  if (champs.type === undefined && !avant) champs.type = entree.defauts.type;
  const definis = Object.fromEntries(Object.entries(champs).filter(([, v]) => v !== undefined));
  const { versions, suivi } = avant ? fusionner(avant.versions, entree.versions, garder, avecImages) : reprendre(entree.versions, garder);
  const apres: Fiche = { ...base, ...definis, droits: { ...base.droits, ...droits }, versions };
  apres.etiquettes = unirNoms(apres.etiquettes, connus.etiquettes);
  apres.supports = unirNoms(apres.supports, connus.supports);
  // Désarchiver est un geste à part, fait sur la fiche.
  if (avant?.archiveeLe) apres.archiveeLe = avant.archiveeLe;
  const differences: Difference[] = [];
  if (avant) {
    for (const champ of Object.keys(apres) as (keyof Fiche)[]) {
      if (empreinte(avant[champ]) !== empreinte(apres[champ])) {
        differences.push({ champ, avant: avant[champ], apres: apres[champ] });
      }
    }
    if (differences.length > 0 && avant.allumee) differences.push({ champ: 'allumee', avant: true, apres: false });
  }
  return { entree, avant, apres, differences, suivi };
}

/** Types du fichier absents de la base. Un préfixe déjà pris est une erreur. */
function nouveauxTypes(source: Source, existant: Existant, erreurs: Erreur[]): TypeContenu[] {
  const codes = new Set(existant.types.map((t) => t.code));
  const prefixes = new Set(existant.types.map((t) => t.prefixe));
  return source.types.filter((t, i) => {
    if (codes.has(t.code)) return false;
    // Les mêmes formes que l'écran des types : mieux vaut le dire à l'aperçu qu'échouer à l'écriture.
    if (!/^[a-z0-9-]{2,40}$/.test(t.code)) {
      erreurs.push({ endroit: `types[${i}].code`, message: `« ${t.code} » : lettres sans accent, chiffres et tirets, sans majuscule.` });
      return false;
    }
    if (!/^[A-Z]{2,6}$/.test(t.prefixe)) {
      erreurs.push({ endroit: `types[${i}].prefixe`, message: `« ${t.prefixe} » : de 2 à 6 lettres majuscules.` });
      return false;
    }
    if (prefixes.has(t.prefixe)) {
      erreurs.push({ endroit: `types[${i}].prefixe`, message: `Le préfixe « ${t.prefixe} » est déjà pris.` });
      return false;
    }
    prefixes.add(t.prefixe);
    return true;
  });
}

/** Écarte les fiches qui citent une fiche absente, puis celles qui citaient les écartées. */
function sansReferencesAbsentes(
  aEcrire: Set<Candidate>, presents: ReadonlySet<string>, erreurs: Erreur[],
): void {
  const prevus = new Set([...aEcrire].map((c) => c.apres.numero));
  /** Pour chaque fiche absente de la base, celles qui se mettent à la citer. */
  const citantes = new Map<string, Candidate[]>();
  for (const c of aEcrire) {
    const deja = new Set([...(c.avant?.dependances ?? []), ...(c.avant?.reponsesRequises ?? [])]);
    for (const n of new Set([...c.apres.dependances, ...c.apres.reponsesRequises])) {
      if (presents.has(n) || deja.has(n)) continue;
      const liste = citantes.get(n);
      if (liste) liste.push(c);
      else citantes.set(n, [c]);
    }
  }
  const manquantes = new Map<Candidate, string[]>();
  const absents = [...citantes.keys()].filter((n) => !prevus.has(n));
  // La liste grandit pendant qu'on la parcourt : chaque numéro ne passe qu'une fois.
  for (const n of absents) {
    for (const c of citantes.get(n) ?? []) {
      const deja = manquantes.get(c);
      if (deja) deja.push(n);
      else {
        manquantes.set(c, [n]);
        if (!presents.has(c.apres.numero)) absents.push(c.apres.numero);
      }
    }
  }
  for (const c of aEcrire) {
    const absentes = manquantes.get(c);
    if (!absentes) continue;
    erreurs.push({ endroit: c.entree.endroit, message: `Fiche citée mais absente : ${absentes.join(', ')}.` });
    aEcrire.delete(c);
  }
}

function avertir(ecrites: Candidate[], tout: Candidate[], options: OptionsImport): string[] {
  const liste = (c: Candidate[]) =>
    c.slice(0, 20).map((x) => x.apres.numero).join(', ') + (c.length > 20 ? `… (${c.length} en tout)` : '');
  const messages = ['Rien ne sera allumé : tout ce qui est importé arrive éteint.'];
  const marquees = tout.filter((c) => c.entree.allumee && !c.avant);
  if (marquees.length) messages.push(`Allumées dans le fichier : ${liste(marquees)}. Chaque fiche arrivera éteinte.`);
  const eteintes = tout.filter((c) => c.avant?.allumee && c.differences.length > 0);
  if (eteintes.length) messages.push(`Allumées aujourd’hui, elles seront éteintes si vous les remplacez : ${liste(eteintes)}.`);
  if (!options.garderValidations && tout.some((c) => c.entree.versions.some((v) => v.valideeLe))) {
    messages.push('Les validations du fichier ne sont pas gardées : les mots seront à valider.');
  }
  const archivees = tout.filter((c) => c.avant?.archiveeLe && c.entree.champs.archiveeLe === null);
  if (archivees.length) messages.push(`Archivées ici, elles le restent : ${liste(archivees)}. Désarchivez-les sur leur fiche.`);
  const partagees = ecrites.filter((c) => c.apres.partageeAvecAssistant && !c.avant?.partageeAvecAssistant);
  if (partagees.length) messages.push(`Ces fiches seront partagées avec l’assistant : ${liste(partagees)}.`);
  const presentes = new Set(tout.flatMap((c) => (c.avant ? [c.avant.numero] : [])));
  const inconnus = (options.remplacer ?? []).filter((n) => !presentes.has(n));
  if (inconnus.length) messages.push(`Rien à remplacer pour : ${inconnus.slice(0, 20).join(', ')}.`);
  return messages;
}

function preparerUsages(source: Source, retenues: Map<string, Candidate>, existant: Existant, erreurs: Erreur[]): Usage[] {
  const presents = new Map((existant.usages ?? []).map((u) => [u.id, u]));
  return source.usages.flatMap((usage, i) => {
    const c = retenues.get(usage.fiche);
    if (!c) return [];
    if (usage.retireLe !== null && usage.retireLe < usage.sortiLe) {
      erreurs.push({ endroit: `usages[${i}]`, message: 'La date de retrait est avant la date de sortie.' });
      return [];
    }
    const ecrit = { ...usage, versionNumero: c.suivi.get(usage.versionNumero) ?? usage.versionNumero };
    const deja = presents.get(usage.id);
    if (!deja) return [ecrit];
    if (empreinte(deja) !== empreinte(ecrit)) {
      erreurs.push({ endroit: `usages[${i}]`, message: 'Un autre usage porte déjà cet identifiant. Il est gardé.' });
    }
    return [];
  });
}

/** Remplace chaque empreinte du fichier par celle de l'image réencodée. `null` : la fiche est écartée. */
function traduireImages(entree: Entree, images: OptionsImport['images'], erreurs: Erreur[]): Entree | null {
  if (!images) return entree;
  let refusee = false;
  const versions = entree.versions.map((v, i) => {
    if (!v.image) return v;
    const traduite = images.get(v.image);
    if (traduite && 'empreinte' in traduite) return { ...v, image: traduite.empreinte };
    refusee = true;
    erreurs.push({
      endroit: `${entree.endroit}.versions[${i}].image`,
      message: traduite?.erreur ?? 'Image absente du fichier.',
    });
    return v;
  });
  return refusee ? null : { ...entree, versions };
}

export function preparerImport(octets: Uint8Array, existant: Existant, options: OptionsImport): Preparation {
  const lu = lireSource(octets, options);
  const apercu: Apercu = {
    format: null, nouvelles: [], presentes: [], erreurs: [], avertissements: [], champsIgnores: [], images: 0,
  };
  if (!lu.ok) {
    apercu.erreurs = lu.erreurs;
    return { apercu, fiches: [], types: [], usages: [], journal: [], reglages: {}, images: [] };
  }
  const source = lu.valeur;
  const erreurs = [...source.erreurs];
  const types = nouveauxTypes(source, existant, erreurs);
  const typesConnus = new Set([...existant.types, ...types].map((t) => t.code));
  const presentes = new Map(existant.fiches.map((f) => [f.numero, f]));
  const prefixes = new Set([...existant.types, ...types].map((t) => t.prefixe));
  const connus: NomsConnus = {
    etiquettes: ecrituresDeNoms(existant.fiches.flatMap((f) => f.etiquettes)),
    supports: ecrituresDeNoms(existant.fiches.flatMap((f) => f.supports)),
  };
  const fois = new Map<string, number>();
  for (const e of source.entrees) fois.set(e.numero, (fois.get(e.numero) ?? 0) + 1);
  const remplacer = new Set(options.remplacer);
  const garder = options.garderValidations === true;

  const tout: Candidate[] = [];
  const aEcrire = new Set<Candidate>();
  const identiques: Candidate[] = [];
  for (const lue of source.entrees) {
    const entree = traduireImages(lue, options.images, erreurs);
    if (!entree) continue;
    if (fois.get(entree.numero)! > 1) {
      erreurs.push({ endroit: entree.endroit, message: `Le numéro « ${entree.numero} » est en double dans le fichier.` });
      continue;
    }
    const c = candidate(entree, presentes.get(entree.numero), garder, connus, source.format === 'export-complet');
    const [, prefixe, rang] = /^(.+)-(\d+)$/.exec(entree.numero) ?? [];
    if (!c.avant && prefixe && prefixes.has(prefixe) && Number(rang) > LIMITES.rang) {
      erreurs.push({ endroit: entree.endroit, message: `Le numéro « ${entree.numero} » est trop grand : ${LIMITES.rang} au plus.` });
      continue;
    }
    // Le « moment » ne s'écrit que sur une fiche nouvelle : sinon, le dire.
    const moment = entree.defauts.resume;
    if (c.avant && moment && !c.avant.resume.includes(moment)) ignorer(source, entree.endroit, 'moment', moment);
    if (c.avant && c.differences.length === 0) {
      tout.push(c);
      identiques.push(c);
      continue;
    }
    const controle = schemas.fiche.safeParse(c.apres, { error: enFrancais });
    const problemes = controle.success ? [] : controle.error.issues;
    for (const p of problemes) {
      const champ = endroit(p.path);
      const ou = source.format === 'csv' ? `${entree.endroit}, ${champ}` : `${entree.endroit}.${champ}`;
      erreurs.push({ endroit: ou, message: p.message });
    }
    if (controle.success && !typesConnus.has(c.apres.type)) {
      erreurs.push({ endroit: entree.endroit, message: `Type inconnu : « ${c.apres.type} ».` });
      continue;
    }
    if (!controle.success) continue;
    tout.push(c);
    if (!c.avant || remplacer.has(entree.numero)) aEcrire.add(c);
  }
  sansReferencesAbsentes(aEcrire, new Set(presentes.keys()), erreurs);

  const ecrites = tout.filter((c) => aEcrire.has(c));
  const fiches = ecrites.map((c) => {
    const { avant } = c;
    // Éteinte, et aucune confirmation « plus tard » reprise : il faudra la refaire.
    const fiche: Fiche = {
      ...c.apres,
      allumee: false,
      premiereConfirmationLe: null,
      allumeeLe: avant?.allumeeLe ?? null,
      eteinteLe: avant ? (avant.allumee ? options.maintenant : avant.eteinteLe) : null,
    };
    return { action: avant ? ('remplacer' as const) : ('creer' as const), fiche };
  });

  const retenues = new Map([...ecrites, ...identiques].map((c) => [c.apres.numero, c]));
  const usages = preparerUsages(source, retenues, existant, erreurs);
  const usagesPresents = new Set((existant.usages ?? []).map((u) => u.id));
  const perdus = source.usages.filter((u) => !retenues.has(u.fiche) && !usagesPresents.has(u.id)).length;
  const images = [...new Set(fiches.flatMap((f) => f.fiche.versions.flatMap((v) => (v.image ? [v.image] : []))))];
  apercu.images = images.length;
  apercu.format = source.format;
  apercu.champsIgnores = source.champsIgnores;
  apercu.nouvelles = ecrites
    .filter((c) => !c.avant)
    .map((c) => ({ numero: c.apres.numero, titre: c.apres.titre, type: c.apres.type }));
  apercu.presentes = tout
    .filter((c) => c.avant)
    .map((c) => ({
      numero: c.apres.numero,
      titre: c.avant!.titre,
      differences: c.differences,
      remplacer: aEcrire.has(c),
    }));
  apercu.avertissements = avertir(ecrites, tout, options);
  if (perdus) apercu.avertissements.push(`Usages non repris, car leur fiche n’est pas écrite : ${perdus}.`);
  if (source.ignoresEnPlus) {
    apercu.avertissements.push(`Champs ignorés en plus de la liste : ${source.ignoresEnPlus}.`);
  }
  apercu.erreurs = borner(erreurs);
  return { apercu, fiches, types, usages, journal: source.journal, reglages: source.reglages, images };
}

/** L'aperçu seul : rien n'est à écrire. */
export function analyserImport(octets: Uint8Array, existant: Existant, options: OptionsImport): Apercu {
  return preparerImport(octets, existant, options).apercu;
}
