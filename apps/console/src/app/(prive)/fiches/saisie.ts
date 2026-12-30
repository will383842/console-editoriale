/**
 * Le formulaire d'une fiche, en texte. On ne reporte sur la fiche que les rubriques
 * que la personne a vraiment changées : le reste, même changé par un autre, est gardé.
 */
import { PUBLICS, modifierVersion, unirNoms, type Fiche, type Instant, type Public } from '@console/noyau';

export const RUBRIQUES = {
  type: 'Type',
  titre: 'Titre de travail',
  titrePublic: 'Titre public',
  texte: 'Texte public',
  image: 'Image',
  resume: 'Résumé',
  source: 'Source',
  auteur: 'Auteur',
  dateEvenement: 'Date de l’événement',
  lien: 'Lien',
  contenuDeTiers: 'Contenu de tiers',
  titulaire: 'Titulaire des droits',
  usagePermis: 'Usage permis',
  piece: 'Pièce des droits',
  finLe: 'Fin des droits',
  personnes: 'Personnes citées',
  publics: 'Publics',
  etiquettes: 'Étiquettes',
  supports: 'Supports',
  dependances: 'Fiches nécessaires',
  reponsesRequises: 'Réponses requises',
  signal: 'Signal',
  risque: 'Risque',
  rappelLe: 'Rappel prévu',
} as const;
export type Rubrique = keyof typeof RUBRIQUES;
export type Saisie = Partial<Record<Rubrique, string>>;

const CLES = Object.keys(RUBRIQUES) as Rubrique[];
const lignes = (t: string) => t.replace(/\r\n?/g, '\n');
const derniere = (f: Fiche) =>
  f.versions.reduce<{ numero: number; textePublic: string; image?: string | null }>(
    (t, v) => (v.numero > t.numero ? v : t), { numero: 0, textePublic: '' },
  );

export function versSaisie(f: Fiche): Record<Rubrique, string> {
  const brut: Record<Rubrique, string> = {
    type: f.type,
    titre: f.titre,
    titrePublic: f.titrePublic ?? '',
    texte: derniere(f).textePublic,
    image: derniere(f).image ?? '',
    resume: f.resume,
    source: f.source ?? '',
    auteur: f.auteur ?? '',
    dateEvenement: f.dateEvenement ?? '',
    lien: f.lien ?? '',
    contenuDeTiers: f.droits.contenuDeTiers ? 'oui' : '',
    titulaire: f.droits.titulaire ?? '',
    usagePermis: f.droits.usagePermis ?? '',
    piece: f.droits.piece ?? '',
    finLe: f.droits.finLe ?? '',
    personnes: JSON.stringify(f.personnes.map((p) => ({ nom: p.nom, accordEcrit: p.accordEcrit, piece: p.piece }))),
    publics: PUBLICS.filter((p) => f.publics.includes(p)).join(','),
    etiquettes: f.etiquettes.join(', '),
    supports: f.supports.join(', '),
    dependances: f.dependances.join(', '),
    reponsesRequises: f.reponsesRequises.join(', '),
    signal: f.signal ?? '',
    risque: f.risque ?? '',
    rappelLe: f.rappelLe ?? '',
  };
  for (const c of CLES) brut[c] = lignes(brut[c]);
  return brut;
}

/** Lit le formulaire. Une rubrique non montrée reste absente, donc inchangée. */
export function lireFormulaire(donnees: FormData): Saisie {
  const saisie: Saisie = {};
  for (const c of CLES) {
    const v = donnees.get(c);
    if (typeof v === 'string') saisie[c] = lignes(v);
  }
  // Une case non cochée n'est pas envoyée.
  saisie.contenuDeTiers = donnees.get('contenuDeTiers') ? 'oui' : '';
  saisie.publics = PUBLICS.filter((p) => donnees.getAll('publics').includes(p)).join(',');
  const personnes = [];
  for (let i = 0; i < 100; i++) {
    const nom = String(donnees.get(`personne.${i}.nom`) ?? '').trim();
    if (!nom) continue;
    const piece = String(donnees.get(`personne.${i}.piece`) ?? '').trim();
    personnes.push({ nom, accordEcrit: Boolean(donnees.get(`personne.${i}.accord`)), piece: piece || null });
  }
  saisie.personnes = JSON.stringify(personnes);
  return saisie;
}

const facultatif = (t: string) => (t.trim() === '' ? null : t.trim());
const liste = (t: string, separateur: RegExp) => [...new Set(t.split(separateur).map((x) => x.trim()).filter(Boolean))];
const NOMS = /[,;\n]+/;
const NUMEROS = /[\s,;]+/;

/** Les rubriques dont la saisie diffère de ce qui avait été montré. */
export const rubriquesChangees = (saisie: Saisie, avant: Saisie): Rubrique[] =>
  CLES.filter((c) => saisie[c] !== undefined && saisie[c] !== (avant[c] ?? ''));

/**
 * La fiche avec les changements. Le texte et l'image passent par le noyau : ils deviennent une
 * version en attente. `image` : absente, elle ne change pas ; `null`, elle est retirée.
 */
export function appliquer(
  fiche: Fiche, saisie: Saisie, avant: Saisie, par: string, maintenant: Instant, image?: string | null,
): Fiche {
  let f: Fiche = { ...fiche, droits: { ...fiche.droits } };
  for (const c of rubriquesChangees(saisie, avant)) {
    const v = saisie[c]!;
    switch (c) {
      case 'type': f.type = v; break;
      case 'titre': f.titre = v; break;
      case 'resume': f.resume = v; break;
      case 'titrePublic':
      case 'source':
      case 'auteur':
      case 'dateEvenement':
      case 'lien':
      case 'signal':
      case 'risque':
      case 'rappelLe':
        f[c] = facultatif(v); break;
      case 'contenuDeTiers': f.droits.contenuDeTiers = v === 'oui'; break;
      case 'titulaire':
      case 'usagePermis':
      case 'piece':
      case 'finLe':
        f.droits[c] = facultatif(v); break;
      case 'personnes': f.personnes = JSON.parse(v) as Fiche['personnes']; break;
      case 'publics': f.publics = liste(v, NOMS) as Public[]; break;
      case 'etiquettes':
      case 'supports':
        f[c] = unirNoms(liste(v, NOMS)); break;
      case 'dependances':
      case 'reponsesRequises':
        f[c] = liste(v, NUMEROS); break;
      case 'texte':
      case 'image': break;
    }
  }
  const texte = saisie.texte !== undefined && saisie.texte !== (avant.texte ?? '') ? saisie.texte : undefined;
  if (texte !== undefined || image !== undefined) {
    // Le noyau refuse une fiche archivée : l'appelant l'a déjà vérifié.
    const r = modifierVersion(f, { textePublic: texte, image }, par, maintenant);
    if (r.ok) f = r.valeur;
  }
  return f;
}
