/** CSV de la bibliothèque : point-virgule, UTF-8 avec BOM, formules de tableur neutralisées. */
import type { Fiche } from '@console/noyau';
import { ErreurDonnees, type Lecture, echec } from './erreurs';
import { LIMITES } from './limites';

export const COLONNES = [
  'numero', 'type', 'titre', 'titre_public', 'resume', 'source', 'auteur', 'date_evenement', 'lien', 'niveau',
  'publics', 'etiquettes', 'supports', 'dependances', 'reponses_requises', 'signal', 'risque', 'personnes',
  'contenu_de_tiers', 'droits_titulaire', 'droits_usage_permis', 'droits_piece', 'droits_fin_le', 'rappel_le',
  'texte_public', 'texte_valide',
] as const;
export type Colonne = (typeof COLONNES)[number];

/** Début de cellule qu'un tableur peut lire comme une formule, même après des espaces. */
const FORMULE = /^'*(?:[\t\r\n]|\s*[=+\-@＝＋－＠])/;
const proteger = (v: string) => (FORMULE.test(v) ? `'${v}` : v);
export const liberer = (v: string) => (v.startsWith("'") && FORMULE.test(v) ? v.slice(1) : v);

const joindre = (liste: string[]) => liste.map((v) => v.replace(/[\\|]/g, '\\$&')).join(' | ');

export function separer(cellule: string): string[] {
  const morceaux = [''];
  for (let i = 0; i < cellule.length; i++) {
    const c = cellule[i]!;
    if (c === '|') morceaux.push('');
    else morceaux[morceaux.length - 1] += c === '\\' && i + 1 < cellule.length ? cellule[++i]! : c;
  }
  return morceaux.map((m) => m.trim()).filter((m) => m !== '');
}

function cellules(f: Fiche): Record<Colonne, string> {
  const derniere = [...f.versions].sort((a, b) => b.numero - a.numero)[0];
  return {
    numero: f.numero,
    type: f.type,
    titre: f.titre,
    titre_public: f.titrePublic ?? '',
    resume: f.resume,
    source: f.source ?? '',
    auteur: f.auteur ?? '',
    date_evenement: f.dateEvenement ?? '',
    lien: f.lien ?? '',
    niveau: f.niveau,
    publics: joindre(f.publics),
    etiquettes: joindre(f.etiquettes),
    supports: joindre(f.supports),
    dependances: joindre(f.dependances),
    reponses_requises: joindre(f.reponsesRequises),
    signal: f.signal ?? '',
    risque: f.risque ?? '',
    personnes: f.personnes.length > 0 ? JSON.stringify(f.personnes) : '',
    contenu_de_tiers: f.droits.contenuDeTiers ? 'oui' : 'non',
    droits_titulaire: f.droits.titulaire ?? '',
    droits_usage_permis: f.droits.usagePermis ?? '',
    droits_piece: f.droits.piece ?? '',
    droits_fin_le: f.droits.finLe ?? '',
    rappel_le: f.rappelLe ?? '',
    texte_public: derniere?.textePublic ?? '',
    texte_valide: derniere ? (derniere.valideeLe ? 'oui' : 'non') : '',
  };
}

const ligne = (valeurs: string[]) => valeurs.map((v) => `"${proteger(v).replace(/"/g, '""')}"`).join(';');

/**
 * `vue` est obligatoire : elle rend la fiche telle que le demandeur peut la lire, ou `null`.
 * Passez `(f) => vuePour(f, role, toutes)` du noyau. La règle reste au noyau.
 */
export function exporterCsv(fiches: Fiche[], options: { vue: (f: Fiche) => Fiche | null }): Uint8Array {
  if (typeof options?.vue !== 'function') {
    throw new ErreurDonnees([{ endroit: '', message: 'Dites ce que le demandeur a le droit de voir.' }]);
  }
  const vues = fiches
    .map(options.vue)
    .filter((f) => f !== null)
    .sort((a, b) => (a.numero < b.numero ? -1 : a.numero > b.numero ? 1 : 0));
  const lignes = [ligne([...COLONNES]), ...vues.map((f) => ligne(COLONNES.map((c) => cellules(f)[c])))];
  return new TextEncoder().encode(`\uFEFF${lignes.join('\r\n')}\r\n`);
}

export interface LigneCsv {
  /** Numéro de ligne dans le fichier, à partir de 1. */
  ligne: number;
  cases: string[];
}

/** Découpe un CSV au point-virgule. Les lignes entièrement vides sont sautées. */
export function decouperCsv(texte: string): Lecture<LigneCsv[]> {
  const lignes: LigneCsv[] = [];
  let cases: string[] = [];
  let valeur = '';
  let entreGuillemets = false;
  let courante = 1;
  let debut = 1;
  const finCase = () => {
    cases.push(valeur);
    valeur = '';
  };
  const finLigne = () => {
    finCase();
    if (cases.some((c) => c !== '')) lignes.push({ ligne: debut, cases });
    cases = [];
    debut = courante;
  };
  for (let i = 0; i < texte.length; i++) {
    const c = texte[i]!;
    if (c === '\n') courante++;
    if (entreGuillemets) {
      if (c !== '"') valeur += c;
      else if (texte[i + 1] === '"') valeur += texte[++i]!;
      else entreGuillemets = false;
    } else if (c === '"' && valeur === '') entreGuillemets = true;
    else if (c === ';') finCase();
    else if (c === '\n') finLigne();
    else if (c !== '\r' || texte[i + 1] !== '\n') valeur += c;
    if (lignes.length > LIMITES.fiches + 1) return echec('Trop de lignes.');
    if (cases.length > 100) return echec('Trop de colonnes.', `ligne ${debut}`);
  }
  if (entreGuillemets) return echec('Un guillemet n’est pas fermé.', `ligne ${debut}`);
  if (valeur !== '' || cases.length > 0) finLigne();
  return { ok: true, valeur: lignes };
}
