/** Chaque format d'import est ramené à la même forme : une liste de fiches à comparer. */
import type { Fiche, Usage, Version } from '@console/noyau';
import { z } from 'zod';
import { lireExportComplet, type ImageFichier } from './complet';
import { COLONNES, decouperCsv, liberer, separer, type Colonne } from './csv';
import { echec, endroit, type Erreur, type Lecture } from './erreurs';
import { LIMITES } from './limites';
import { lireJson, lireTexte } from './lecture';
import type { EntreeJournal, TypeContenu } from './schemas';

export type FormatImport = 'export-complet' | 'activation-v4' | 'csv';
export interface ChampIgnore {
  endroit: string;
  champ: string;
  /** La valeur écartée, en JSON, coupée à 200 caractères. */
  valeur: string;
}

type Champs = Partial<Omit<Fiche, 'numero' | 'versions' | 'droits' | 'allumee' | 'allumeeLe' | 'eteinteLe' | 'premiereConfirmationLe'>> & {
  droits?: Partial<Fiche['droits']>;
};

export interface Entree {
  endroit: string;
  numero: string;
  /** Écrits sur une fiche nouvelle comme sur une fiche remplacée. */
  champs: Champs;
  /** Écrits sur une fiche nouvelle seulement. */
  defauts: Champs;
  /** Numéro 0 : « le texte actuel », sans numéro connu. */
  versions: Version[];
  /** La fiche est marquée allumée dans le fichier. */
  allumee: boolean;
}

export interface Source {
  format: FormatImport;
  entrees: Entree[];
  erreurs: Erreur[];
  champsIgnores: ChampIgnore[];
  /** Champs ignorés au-delà de la liste, qui est bornée. */
  ignoresEnPlus: number;
  types: TypeContenu[];
  usages: Usage[];
  journal: EntreeJournal[];
  reglages: Record<string, unknown>;
  /** Export complet seulement. */
  images: ImageFichier[];
}

interface Contexte {
  maintenant: string;
  auteur: string;
  typeParDefaut?: string;
}

const source = (format: FormatImport): Source => ({
  format,
  entrees: [],
  erreurs: [],
  champsIgnores: [],
  ignoresEnPlus: 0,
  types: [],
  usages: [],
  journal: [],
  reglages: {},
  images: [],
});

export const ignorer = (s: Source, ou: string, champ: string, valeur: unknown) => {
  if (s.champsIgnores.length < 1000) {
    s.champsIgnores.push({
      endroit: ou,
      champ,
      valeur: valeur === undefined ? '' : JSON.stringify(valeur).slice(0, 200),
    });
  } else s.ignoresEnPlus++;
};

const texteActuel = (textePublic: string, valide: boolean, numero: number, ctx: Contexte): Version => ({
  numero,
  textePublic,
  creeeLe: ctx.maintenant,
  creeePar: ctx.auteur,
  valideeLe: valide ? ctx.maintenant : null,
  valideePar: valide ? ctx.auteur : null,
});

// --- Export complet --------------------------------------------------------

function depuisComplet(octets: Uint8Array): Lecture<Source> {
  const lu = lireExportComplet(octets);
  if (!lu.ok) return lu;
  const { fiches, types, usages, journal, reglages, images } = lu.valeur;
  const entrees = fiches.map((f, i): Entree => {
    const { numero, versions, allumee, ...reste } = f;
    // Les dates d'allumage ne sont jamais reprises.
    const champs = Object.fromEntries(
      Object.entries(reste).filter(([c]) => !['allumeeLe', 'eteinteLe', 'premiereConfirmationLe'].includes(c)),
    ) as Champs;
    // `image: null` et l'absence disent la même chose : on n'en garde qu'une écriture.
    const lues = versions.map(({ image, ...v }) => (image ? { ...v, image } : v));
    return { endroit: `fiches[${i}]`, numero, champs, defauts: {}, versions: lues, allumee };
  });
  return { ok: true, valeur: { ...source('export-complet'), entrees, types, usages, journal, reglages, images: images ?? [] } };
}

// --- Activation v4 ---------------------------------------------------------

const element = z.looseObject({
  id: z.string(),
  niveau: z.enum(['ouvert', 'eteint', 'plus_tard', 'jamais']),
  titre: z.string(),
  texte_public: z.string().nullish(),
  depend_de: z.array(z.string()).nullish(),
  reponses_requises: z.array(z.string()).nullish(),
  supports: z.array(z.string()).nullish(),
  signal: z.string().nullish(),
  moment: z.string().nullish(),
  valide: z.boolean().nullish(),
  allume: z.boolean().nullish(),
});

const REPRIS = new Set([
  'id', 'niveau', 'titre', 'texte_public', 'depend_de', 'reponses_requises', 'supports', 'signal', 'moment', 'valide',
]);
/** Connus mais non repris : signalés seulement s'ils contiennent quelque chose. */
const NON_REPRIS = new Set(['socle', 'allume', 'reponse_validee', 'date_allumage', 'a_mettre_a_jour']);
const sansContenu = (v: unknown) => v === null || v === false || v === '' || (Array.isArray(v) && v.length === 0);

function depuisActivation(racine: Record<string, unknown>, ctx: Contexte): Lecture<Source> {
  const elements = racine.elements;
  if (!Array.isArray(elements)) return echec('La liste des éléments est absente.', 'elements');
  if (elements.length > LIMITES.fiches) return echec('Trop d’éléments.', 'elements');
  const s = source('activation-v4');
  for (const [champ, valeur] of Object.entries(racine)) {
    if (champ !== 'version' && champ !== 'elements') ignorer(s, '', champ, valeur);
  }
  elements.forEach((brut, i) => {
    const ou = `elements[${i}]`;
    const lu = element.safeParse(brut);
    if (!lu.success) {
      for (const p of lu.error.issues) {
        s.erreurs.push({ endroit: endroit(['elements', i, ...p.path]), message: 'Valeur absente ou non reconnue.' });
      }
      return;
    }
    const e = lu.data;
    for (const [champ, valeur] of Object.entries(e)) {
      if (REPRIS.has(champ) || (NON_REPRIS.has(champ) && sansContenu(valeur))) continue;
      ignorer(s, ou, champ, valeur);
    }
    s.entrees.push({
      endroit: ou,
      numero: e.id,
      champs: {
        niveau: e.niveau,
        // Titre de travail : il ne sort jamais. Le titre public reste vide.
        titre: e.titre,
        dependances: e.depend_de ?? undefined,
        reponsesRequises: e.reponses_requises ?? undefined,
        supports: e.supports ?? undefined,
        signal: e.signal || undefined,
      },
      // La fiche n'a pas de rubrique « moment » : il est noté dans le résumé.
      defauts: { type: ctx.typeParDefaut, resume: e.moment ? `Moment : ${e.moment}` : '' },
      versions: e.texte_public ? [texteActuel(e.texte_public, e.valide === true, 0, ctx)] : [],
      allumee: e.allume === true,
    });
  });
  return { ok: true, valeur: s };
}

// --- CSV -------------------------------------------------------------------

const personnes = z.array(z.strictObject({ nom: z.string(), accordEcrit: z.boolean(), piece: z.string().nullable() }));

/** Rend les champs d'une ligne. Une case vide est absente : elle n'efface rien. */
function champsCsv(valeurs: Map<Colonne, string>, refus: (colonne: Colonne, message: string) => void): Champs {
  const champs: Champs = {};
  const droits: Partial<Fiche['droits']> = {};
  const ouiNon = (colonne: Colonne, v: string): boolean => {
    const mot = v.trim().toLowerCase();
    if (mot !== 'oui' && mot !== 'non') refus(colonne, 'Écrivez « oui » ou « non ».');
    return mot === 'oui';
  };
  for (const [colonne, v] of valeurs) {
    switch (colonne) {
      case 'type': champs.type = v.trim(); break;
      case 'titre': champs.titre = v; break;
      case 'titre_public': champs.titrePublic = v; break;
      case 'resume': champs.resume = v; break;
      case 'source': champs.source = v; break;
      case 'auteur': champs.auteur = v; break;
      case 'date_evenement': champs.dateEvenement = v.trim(); break;
      case 'lien': champs.lien = v.trim(); break;
      case 'niveau': champs.niveau = v.trim() as Fiche['niveau']; break;
      case 'publics': champs.publics = separer(v) as Fiche['publics']; break;
      case 'etiquettes': champs.etiquettes = separer(v); break;
      case 'supports': champs.supports = separer(v); break;
      case 'dependances': champs.dependances = separer(v); break;
      case 'reponses_requises': champs.reponsesRequises = separer(v); break;
      case 'signal': champs.signal = v; break;
      case 'risque': champs.risque = v; break;
      case 'rappel_le': champs.rappelLe = v.trim(); break;
      case 'contenu_de_tiers': droits.contenuDeTiers = ouiNon(colonne, v); break;
      case 'droits_titulaire': droits.titulaire = v; break;
      case 'droits_usage_permis': droits.usagePermis = v; break;
      case 'droits_piece': droits.piece = v; break;
      case 'droits_fin_le': droits.finLe = v.trim(); break;
      case 'personnes': {
        let json: unknown;
        try {
          json = JSON.parse(v);
        } catch {
          json = null;
        }
        const lu = personnes.safeParse(json);
        if (lu.success) champs.personnes = lu.data;
        else refus(colonne, 'Liste de personnes illisible.');
        break;
      }
      default: break;
    }
  }
  if (Object.keys(droits).length > 0) champs.droits = droits;
  return champs;
}

function depuisCsv(texte: string, ctx: Contexte): Lecture<Source> {
  const lu = decouperCsv(texte);
  if (!lu.ok) return lu;
  const [entete, ...lignes] = lu.valeur;
  if (!entete) return echec('Le fichier est vide.');
  const noms = entete.cases.map((c) => liberer(c).trim().toLowerCase());
  if (new Set(noms).size !== noms.length) return echec('Deux colonnes ont le même nom.', 'ligne 1');
  if (!noms.includes('numero')) return echec('La colonne « numero » est absente.', 'ligne 1');
  const s = source('csv');
  const connues = new Set<string>(COLONNES);
  for (const nom of noms) if (!connues.has(nom)) ignorer(s, 'ligne 1', nom, undefined);

  for (const { ligne, cases } of lignes) {
    const ou = `ligne ${ligne}`;
    if (cases.length !== noms.length) {
      s.erreurs.push({ endroit: ou, message: `${cases.length} cases au lieu de ${noms.length}.` });
      continue;
    }
    const valeurs = new Map<Colonne, string>();
    noms.forEach((nom, i) => {
      const v = liberer(cases[i]!);
      if (connues.has(nom) && v !== '') valeurs.set(nom as Colonne, v);
    });
    let refusee = false;
    const refus = (colonne: Colonne, message: string) => {
      refusee = true;
      s.erreurs.push({ endroit: `${ou}, ${colonne}`, message });
    };
    const numero = valeurs.get('numero')?.trim();
    if (!numero) refus('numero', 'Le numéro est obligatoire.');
    const champs = champsCsv(valeurs, refus);
    const valide = valeurs.get('texte_valide')?.trim().toLowerCase() === 'oui';
    const textePublic = valeurs.get('texte_public');
    if (refusee) continue;
    s.entrees.push({
      endroit: ou,
      numero: numero!,
      champs,
      defauts: { type: ctx.typeParDefaut },
      versions: textePublic ? [texteActuel(textePublic, valide, 0, ctx)] : [],
      allumee: false,
    });
  }
  return { ok: true, valeur: s };
}

// ---------------------------------------------------------------------------

/** Reconnaît le format : un JSON commence par « { », le reste est lu comme un CSV. */
export function lireSource(octets: Uint8Array, ctx: Contexte): Lecture<Source> {
  const texte = lireTexte(octets);
  if (!texte.ok) return texte;
  if (!texte.valeur.trimStart().startsWith('{')) return depuisCsv(texte.valeur, ctx);
  const json = lireJson(octets);
  if (!json.ok) return json;
  const racine = json.valeur as Record<string, unknown>;
  if (racine.format === 'export-complet') return depuisComplet(octets);
  if (racine.format === undefined && racine.version === 4) return depuisActivation(racine, ctx);
  return echec('Format non reconnu.', 'format');
}
