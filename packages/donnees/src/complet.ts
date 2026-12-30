/**
 * Export complet : format ouvert « export-complet », version 1.
 * Aucun compte, mot de passe, session, secret TOTP ni code de secours.
 */
import type { Fiche, Instant, Usage } from '@console/noyau';
import { z } from 'zod';
import { ErreurDonnees, borner, echec, endroit, enFrancais, type Erreur, type Lecture } from './erreurs';
import { LIMITES } from './limites';
import { contientUnSecret, defautDeStructure, lireJson } from './lecture';
import * as schemas from './schemas';
import type { EntreeJournal, TypeContenu } from './schemas';

export interface DonneesCompletes {
  exporteLe: Instant;
  fiches: Fiche[];
  usages: Usage[];
  journal: EntreeJournal[];
  types: TypeContenu[];
  /** Réglages non secrets seulement. */
  reglages: Record<string, unknown>;
  /** Les images citées par les versions. Facultatif : un fichier sans image reste lu. */
  images?: ImageFichier[];
}

export interface ImageFichier {
  empreinte: string;
  octets: Uint8Array;
}

const contenu = z.strictObject({
  format: z.literal('export-complet'),
  version: z.literal(1),
  exporteLe: schemas.instant,
  fiches: z.array(schemas.fiche).max(LIMITES.fiches, 'Trop de fiches.'),
  usages: z.array(schemas.usage).max(LIMITES.usages, 'Trop d’usages.'),
  journal: z.array(schemas.entreeJournal).max(LIMITES.journal, 'Journal trop long.'),
  types: z.array(schemas.typeContenu).max(LIMITES.types, 'Trop de types.'),
  reglages: schemas.reglages,
  images: z
    .array(z.strictObject({ empreinte: schemas.empreinte, octets: z.base64('Image illisible : base64 attendu.') }))
    .max(LIMITES.fiches, 'Trop d’images.')
    .optional(),
});

/** Liens entre les listes : doublons et références absentes. */
function incoherences(d: z.output<typeof contenu>): Erreur[] {
  const erreurs: Erreur[] = [];
  const unique = (liste: string, valeurs: (string | number)[]) => {
    const vues = new Set<string | number>();
    valeurs.forEach((v, i) => {
      if (vues.has(v)) erreurs.push({ endroit: `${liste}[${i}]`, message: `« ${v} » est en double.` });
      vues.add(v);
    });
  };
  unique('fiches', d.fiches.map((f) => f.numero));
  unique('usages', d.usages.map((u) => u.id));
  unique('journal', d.journal.map((j) => j.id));
  unique('types', d.types.map((t) => t.code));
  unique('images', (d.images ?? []).map((i) => i.empreinte));

  const images = new Set((d.images ?? []).map((i) => i.empreinte));
  d.fiches.forEach((f, i) => {
    f.versions.forEach((v, j) => {
      if (v.image && !images.has(v.image)) {
        erreurs.push({ endroit: `fiches[${i}].versions[${j}].image`, message: 'Image absente du fichier.' });
      }
    });
  });

  const types = new Set(d.types.map((t) => t.code));
  d.fiches.forEach((f, i) => {
    if (!types.has(f.type)) erreurs.push({ endroit: `fiches[${i}].type`, message: `Type absent : « ${f.type} ».` });
  });
  const versions = new Map(d.fiches.map((f) => [f.numero, new Set(f.versions.map((v) => v.numero))]));
  d.usages.forEach((u, i) => {
    const connues = versions.get(u.fiche);
    if (!connues) erreurs.push({ endroit: `usages[${i}].fiche`, message: `Fiche absente : « ${u.fiche} ».` });
    else if (!connues.has(u.versionNumero)) {
      erreurs.push({ endroit: `usages[${i}].versionNumero`, message: 'Version absente.' });
    }
  });
  return erreurs;
}

function controler(valeur: unknown): Lecture<z.output<typeof contenu>> {
  const lu = contenu.safeParse(valeur, { error: enFrancais });
  if (!lu.success) {
    return { ok: false, erreurs: borner(lu.error.issues.map((i) => ({ endroit: endroit(i.path), message: i.message }))) };
  }
  const erreurs = incoherences(lu.data);
  if (contientUnSecret(lu.data.reglages)) {
    erreurs.push({ endroit: 'reglages', message: 'Un réglage ressemble à un secret. Il ne sort jamais.' });
  }
  lu.data.journal.forEach((j, i) => {
    if (contientUnSecret(j.details)) {
      erreurs.push({ endroit: `journal[${i}].details`, message: 'Un détail ressemble à un secret. Il ne sort jamais.' });
    }
  });
  return erreurs.length > 0 ? { ok: false, erreurs: borner(erreurs) } : { ok: true, valeur: lu.data };
}

export function lireExportComplet(octets: Uint8Array): Lecture<DonneesCompletes> {
  const json = lireJson(octets);
  if (!json.ok) return json;
  const entete = json.valeur as { format?: unknown; version?: unknown } | null;
  if (entete?.format !== 'export-complet') return echec('Ce fichier n’est pas un export complet.', 'format');
  if (entete.version !== 1) return echec('Version d’export inconnue.', 'version');
  const lu = controler(json.valeur);
  if (!lu.ok) return lu;
  const { exporteLe, fiches, usages, journal, types, reglages } = lu.valeur;
  const images = (lu.valeur.images ?? []).map((i) => ({
    empreinte: i.empreinte,
    octets: new Uint8Array(Buffer.from(i.octets, 'base64')),
  }));
  return { ok: true, valeur: { exporteLe, fiches, usages, journal, types, reglages, ...(images.length ? { images } : {}) } };
}

const comparer = <T extends string | number>(a: T, b: T): number => (a < b ? -1 : a > b ? 1 : 0);

/** Les clés d'un JSON libre, rangées : l'écriture ne dépend pas de l'ordre reçu. */
function ranger(valeur: unknown): unknown {
  if (Array.isArray(valeur)) return valeur.map(ranger);
  if (typeof valeur !== 'object' || valeur === null) return valeur;
  return Object.fromEntries(
    Object.entries(valeur)
      .sort(([a], [b]) => comparer(a, b))
      .map(([cle, v]) => [cle, ranger(v)]),
  );
}

/** Lève une `ErreurDonnees` plutôt que d'écrire un fichier illisible ou indiscret. */
export function ecrireExportComplet(donnees: DonneesCompletes): Uint8Array {
  const { images, ...reste } = donnees;
  const ecrites = (images ?? []).map((i) => ({ empreinte: i.empreinte, octets: Buffer.from(i.octets).toString('base64') }));
  const entier = { ...reste, ...(ecrites.length ? { images: ecrites } : {}), format: 'export-complet', version: 1 };
  const defaut = defautDeStructure(entier);
  if (defaut) throw new ErreurDonnees([defaut]);
  const lu = controler(entier);
  if (!lu.ok) throw new ErreurDonnees(lu.erreurs);
  const d = lu.valeur;
  // Zod rend les champs dans l'ordre du schéma ; il reste à ranger les listes.
  const trie = {
    format: d.format,
    version: d.version,
    exporteLe: d.exporteLe,
    fiches: [...d.fiches]
      .sort((a, b) => comparer(a.numero, b.numero))
      .map((f) => ({ ...f, versions: [...f.versions].sort((a, b) => comparer(a.numero, b.numero)) })),
    usages: [...d.usages].sort((a, b) => comparer(a.fiche, b.fiche) || comparer(a.id, b.id)),
    journal: [...d.journal]
      .sort((a, b) => comparer(a.id, b.id))
      .map((j) => ({ ...j, details: ranger(j.details) })),
    types: [...d.types].sort((a, b) => comparer(a.ordre, b.ordre) || comparer(a.code, b.code)),
    reglages: ranger(d.reglages),
    images: d.images && [...d.images].sort((a, b) => comparer(a.empreinte, b.empreinte)),
  };
  const octets = new TextEncoder().encode(`${JSON.stringify(trie, null, 1)}\n`);
  if (octets.byteLength > LIMITES.octets) throw new ErreurDonnees([{ endroit: '', message: 'Export trop gros.' }]);
  return octets;
}
