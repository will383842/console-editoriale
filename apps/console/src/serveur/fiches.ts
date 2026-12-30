import { cleDeNom, type Fiche, type Niveau, type Public, type Role, type Version } from '@console/noyau';
import { z } from 'zod';
import type { Sql } from './base';
import type { Ecriture, Lecture } from './contexte';
import { Conflit, Interdit, Introuvable, SaisieInvalide } from './erreurs';
import type { CalculStatut } from './statut';
import * as schemas from './validation';

export interface FicheLue {
  fiche: Fiche;
  revision: number;
  creeLe: string;
  modifieLe: string;
}

/**
 * Condition SQL de visibilité, sur la table `fiches` nommée `f`.
 * Elle doit rester d'accord avec `visiblePour` du noyau.
 */
export function conditionVisibilite(role: Role): string {
  if (role === 'proprietaire') return '1';
  if (role === 'assistant') return "(f.niveau IN ('ouvert','eteint') OR f.partagee_avec_assistant = 1)";
  return '0';
}

interface LigneFiche {
  id: number;
  numero: string;
  type: string;
  titre: string;
  titre_public: string | null;
  resume: string;
  source: string | null;
  auteur: string | null;
  date_evenement: string | null;
  lien: string | null;
  niveau: Niveau;
  allumee: number;
  allumee_le: string | null;
  eteinte_le: string | null;
  premiere_confirmation_le: string | null;
  contenu_de_tiers: number;
  droits_titulaire: string | null;
  droits_usage_permis: string | null;
  droits_piece: string | null;
  droits_fin_le: string | null;
  signal: string | null;
  risque: string | null;
  rappel_le: string | null;
  partagee_avec_assistant: number;
  archivee_le: string | null;
  revision: number;
  cree_le: string;
  modifie_le: string;
}

/** Rassemble les fiches avec leurs listes, en une requête par table. */
function assembler(db: Sql, lignes: LigneFiche[]): (FicheLue & { id: number })[] {
  if (lignes.length === 0) return [];
  const ids = JSON.stringify(lignes.map((l) => l.id));
  const grouper = <T extends { fiche_id: number }>(sql: string) => {
    const parFiche = new Map<number, T[]>();
    for (const ligne of db.prepare(sql).all(ids) as T[]) {
      const liste = parFiche.get(ligne.fiche_id);
      if (liste) liste.push(ligne);
      else parFiche.set(ligne.fiche_id, [ligne]);
    }
    return (id: number) => parFiche.get(id) ?? [];
  };
  const DANS = 'fiche_id IN (SELECT value FROM json_each(?))';
  const versions = grouper<{
    fiche_id: number;
    numero: number;
    texte_public: string;
    creee_le: string;
    creee_par: string;
    validee_le: string | null;
    validee_par: string | null;
    image: string | null;
  }>(`SELECT * FROM versions WHERE ${DANS} ORDER BY fiche_id, numero`);
  const personnes = grouper<{ fiche_id: number; nom: string; accord_ecrit: number; piece: string | null }>(
    `SELECT * FROM personnes WHERE ${DANS} ORDER BY fiche_id, position`,
  );
  const liste = (sql: string) => grouper<{ fiche_id: number; valeur: string }>(sql);
  const dependances = liste(`SELECT fiche_id, cible AS valeur FROM dependances WHERE ${DANS} ORDER BY fiche_id, position`);
  const reponses = liste(`SELECT fiche_id, cible AS valeur FROM reponses_requises WHERE ${DANS} ORDER BY fiche_id, position`);
  const publics = liste(`SELECT fiche_id, public AS valeur FROM fiche_publics WHERE ${DANS} ORDER BY fiche_id, position`);
  const etiquettes = liste(
    `SELECT fiche_id, nom AS valeur FROM fiche_etiquettes JOIN etiquettes e ON e.id = etiquette_id WHERE ${DANS} ORDER BY fiche_id, position`,
  );
  const supports = liste(
    `SELECT fiche_id, nom AS valeur FROM fiche_supports JOIN supports s ON s.id = support_id WHERE ${DANS} ORDER BY fiche_id, position`,
  );
  const valeurs = (l: { valeur: string }[]) => l.map((x) => x.valeur);

  return lignes.map((l) => ({
    id: l.id,
    revision: l.revision,
    creeLe: l.cree_le,
    modifieLe: l.modifie_le,
    fiche: {
      numero: l.numero,
      type: l.type,
      titre: l.titre,
      titrePublic: l.titre_public,
      resume: l.resume,
      source: l.source,
      auteur: l.auteur,
      dateEvenement: l.date_evenement,
      lien: l.lien,
      droits: {
        contenuDeTiers: l.contenu_de_tiers === 1,
        titulaire: l.droits_titulaire,
        usagePermis: l.droits_usage_permis,
        piece: l.droits_piece,
        finLe: l.droits_fin_le,
      },
      personnes: personnes(l.id).map((p) => ({ nom: p.nom, accordEcrit: p.accord_ecrit === 1, piece: p.piece })),
      publics: valeurs(publics(l.id)) as Public[],
      etiquettes: valeurs(etiquettes(l.id)),
      niveau: l.niveau,
      allumee: l.allumee === 1,
      allumeeLe: l.allumee_le,
      eteinteLe: l.eteinte_le,
      premiereConfirmationLe: l.premiere_confirmation_le,
      dependances: valeurs(dependances(l.id)),
      reponsesRequises: valeurs(reponses(l.id)),
      signal: l.signal,
      risque: l.risque,
      supports: valeurs(supports(l.id)),
      rappelLe: l.rappel_le,
      partageeAvecAssistant: l.partagee_avec_assistant === 1,
      archiveeLe: l.archivee_le,
      versions: versions(l.id).map((v) => ({
        numero: v.numero,
        textePublic: v.texte_public,
        creeeLe: v.creee_le,
        creeePar: v.creee_par,
        valideeLe: v.validee_le,
        valideePar: v.validee_par,
        // Sans image, la rubrique n'est pas écrite.
        ...(v.image === null ? {} : { image: v.image }),
      })),
    },
  }));
}

/** Parmi ces numéros, ceux d'une fiche que ce rôle voit. */
function numerosVisibles(db: Sql, role: Role, numeros: string[]): Set<string> {
  if (numeros.length === 0) return new Set();
  const lignes = db
    .prepare(
      `SELECT f.numero FROM fiches f WHERE f.numero IN (SELECT value FROM json_each(?)) AND ${conditionVisibilite(role)}`,
    )
    .all(JSON.stringify(numeros)) as { numero: string }[];
  return new Set(lignes.map((l) => l.numero));
}

/** Retire ce que ce rôle ne doit pas voir dans des fiches déjà visibles. */
function masquer(db: Sql, role: Role, lues: (FicheLue & { id: number })[]): FicheLue[] {
  if (role === 'proprietaire') return lues.map(sansId);
  const visibles = numerosVisibles(db, role, [...new Set(lues.flatMap((l) => l.fiche.dependances))]);
  const reponsesVisibles = numerosVisibles(db, role, [
    ...new Set(lues.flatMap((l) => l.fiche.reponsesRequises)),
  ]);
  return lues.map((lue) => {
    const { fiche } = lue;
    const partagee = fiche.partageeAvecAssistant;
    return {
      ...sansId(lue),
      fiche: {
        ...fiche,
        dependances: fiche.dependances.filter((n) => visibles.has(n)),
        reponsesRequises: partagee ? fiche.reponsesRequises.filter((n) => reponsesVisibles.has(n)) : [],
        risque: partagee ? fiche.risque : null,
      },
    };
  });
}

const sansId = ({ fiche, revision, creeLe, modifieLe }: FicheLue & { id: number }): FicheLue => ({
  fiche,
  revision,
  creeLe,
  modifieLe,
});

export function lireFiche({ db, session }: Lecture, numero: string): FicheLue | null {
  const { role } = session.compte;
  const lignes = db
    .prepare(`SELECT f.* FROM fiches f WHERE f.numero = ? AND ${conditionVisibilite(role)}`)
    .all(numero) as LigneFiche[];
  return masquer(db, role, assembler(db, lignes))[0] ?? null;
}

const filtres = z.object({
  recherche: z.string().max(200).optional(),
  type: z.string().optional(),
  statut: z.string().optional(),
  public: z.string().optional(),
  niveau: z.string().optional(),
  etiquette: z.string().optional(),
  allumee: z.boolean().optional(),
  /** Les fiches archivées sont retirées des listes, sauf demande. */
  archivees: z.boolean().default(false),
  tri: z.enum(['recent', 'numero', 'titre']).default('recent'),
  page: z.int().min(1).max(1_000_000).catch(1).default(1),
  parPage: z.int().min(1).max(100).default(25),
});
export type Filtres = z.input<typeof filtres>;

export interface Page<T> {
  elements: T[];
  total: number;
  page: number;
  parPage: number;
  pages: number;
}

/** « oeuvre » et « œuvre » sont le même mot : on cherche les deux écritures. */
function ecritures(mot: string): string {
  const variantes = [...new Set([
    mot,
    mot.replace(/œ/gi, 'oe').replace(/æ/gi, 'ae'),
    mot.replace(/oe/gi, 'œ').replace(/ae/gi, 'æ'),
  ])].map((m) => `"${m}"*`);
  return variantes.length > 1 ? `(${variantes.join(' OR ')})` : variantes[0]!;
}

/** Transforme une saisie libre en requête FTS5 : seuls nos opérateurs y entrent. */
export function requeteRecherche(saisie: string): string | null {
  // Un texte collé peut avoir ses accents à part : ils font partie du mot.
  const mots = saisie.normalize('NFC').match(/[\p{L}\p{N}][\p{L}\p{N}\p{M}]*/gu);
  // « AND » écrit : FTS5 le demande entre des parenthèses.
  return mots ? mots.map(ecritures).join(' AND ') : null;
}

const TRIS = {
  recent: 'f.modifie_le DESC, f.id DESC',
  numero: 'f.numero',
  titre: 'f.titre COLLATE NOCASE, f.id',
};

/** Les conditions SQL d'une recherche. La visibilité du rôle est toujours la première. */
function filtrer(role: Role, f: z.output<typeof filtres>): { conditions: string[]; params: Record<string, unknown> } {
  const conditions = [conditionVisibilite(role)];
  const params: Record<string, unknown> = {};
  const ajouter = (condition: string, nom: string, valeur: unknown) => {
    conditions.push(condition);
    params[nom] = valeur;
  };
  conditions.push(f.archivees ? 'f.archivee_le IS NOT NULL' : 'f.archivee_le IS NULL');
  if (f.recherche?.trim()) {
    const requete = requeteRecherche(f.recherche);
    if (requete) ajouter('f.id IN (SELECT rowid FROM recherche WHERE recherche MATCH @q)', 'q', requete);
    else conditions.push('0');
  }
  if (f.type) ajouter('f.type = @type', 'type', f.type);
  if (f.statut) ajouter('f.statut = @statut', 'statut', f.statut);
  if (f.niveau) ajouter('f.niveau = @niveau', 'niveau', f.niveau);
  if (f.allumee !== undefined) ajouter('f.allumee = @allumee', 'allumee', Number(f.allumee));
  if (f.public) {
    ajouter('EXISTS (SELECT 1 FROM fiche_publics p WHERE p.fiche_id = f.id AND p.public = @public)', 'public', f.public);
  }
  if (f.etiquette) {
    ajouter(
      'EXISTS (SELECT 1 FROM fiche_etiquettes fe JOIN etiquettes e ON e.id = fe.etiquette_id WHERE fe.fiche_id = f.id AND e.nom = @etiquette)',
      'etiquette',
      f.etiquette,
    );
  }
  return { conditions, params };
}

export function listerFiches({ db, session }: Lecture, options: Filtres = {}): Page<FicheLue> {
  const f = schemas.valider(filtres, options);
  const { role } = session.compte;
  const { conditions, params } = filtrer(role, f);
  const ou = conditions.join(' AND ');
  const { total } = db.prepare(`SELECT count(*) AS total FROM fiches f WHERE ${ou}`).get(params) as {
    total: number;
  };
  const lignes = db
    .prepare(`SELECT f.* FROM fiches f WHERE ${ou} ORDER BY ${TRIS[f.tri]} LIMIT @limite OFFSET @saut`)
    .all({ ...params, limite: f.parPage, saut: (f.page - 1) * f.parPage }) as LigneFiche[];
  return {
    elements: masquer(db, role, assembler(db, lignes)),
    total,
    page: f.page,
    parPage: f.parPage,
    pages: Math.max(1, Math.ceil(total / f.parPage)),
  };
}

/** Combien de fiches par statut et par type, pour la même recherche : seulement celles que ce rôle voit. */
export function compterFiches({ db, session }: Lecture, options: Filtres = {}): { statut: string; type: string; nombre: number }[] {
  const { conditions, params } = filtrer(session.compte.role, schemas.valider(filtres, { ...options, type: '', statut: '' }));
  return db
    .prepare(`SELECT f.statut, f.type, count(*) AS nombre FROM fiches f WHERE ${conditions.join(' AND ')} GROUP BY f.statut, f.type`)
    .all(params) as { statut: string; type: string; nombre: number }[];
}

/** Les étiquettes des fiches visibles, avec leur nombre. */
export function compterEtiquettes({ db, session }: Lecture): { nom: string; nombre: number }[] {
  return db
    .prepare(
      `SELECT e.nom, count(*) AS nombre FROM etiquettes e
       JOIN fiche_etiquettes fe ON fe.etiquette_id = e.id
       JOIN fiches f ON f.id = fe.fiche_id
       WHERE f.archivee_le IS NULL AND ${conditionVisibilite(session.compte.role)}
       GROUP BY e.id ORDER BY e.nom COLLATE NOCASE`,
    )
    .all() as { nom: string; nombre: number }[];
}

/**
 * TOUTES les fiches, sans filtre de rôle. Réservé aux règles du noyau
 * (allumage, dépendances, export public). N'affichez jamais ce résultat tel quel.
 */
export function chargerToutesLesFiches(db: Sql): Fiche[] {
  const lignes = db.prepare('SELECT * FROM fiches ORDER BY id').all() as LigneFiche[];
  return assembler(db, lignes).map((l) => l.fiche);
}

export function dernierAllumage(db: Sql): string | null {
  return (db.prepare('SELECT max(le) AS le FROM allumages').get() as { le: string | null }).le;
}

export function completerStatuts(db: Sql, statutDe: CalculStatut): void {
  db.transaction(() => {
    const lignes = db.prepare('SELECT * FROM fiches WHERE statut IS NULL').all() as LigneFiche[];
    const ecrire = db.prepare('UPDATE fiches SET statut = ? WHERE id = ?');
    for (const { id, fiche } of assembler(db, lignes)) ecrire.run(statutDe(fiche), id);
  }).immediate();
}

function exigerEcriture(ecriture: Ecriture): void {
  if (ecriture.session.compte.role === 'lecteur') throw new Interdit();
}

function colonnes(fiche: Fiche, statutDe: CalculStatut | null) {
  return {
    type: fiche.type,
    titre: fiche.titre,
    titre_public: fiche.titrePublic,
    resume: fiche.resume,
    source: fiche.source,
    auteur: fiche.auteur,
    date_evenement: fiche.dateEvenement,
    lien: fiche.lien,
    niveau: fiche.niveau,
    allumee: Number(fiche.allumee),
    allumee_le: fiche.allumeeLe,
    eteinte_le: fiche.eteinteLe,
    premiere_confirmation_le: fiche.premiereConfirmationLe,
    contenu_de_tiers: Number(fiche.droits.contenuDeTiers),
    droits_titulaire: fiche.droits.titulaire,
    droits_usage_permis: fiche.droits.usagePermis,
    droits_piece: fiche.droits.piece,
    droits_fin_le: fiche.droits.finLe,
    signal: fiche.signal,
    risque: fiche.risque,
    rappel_le: fiche.rappelLe,
    partagee_avec_assistant: Number(fiche.partageeAvecAssistant),
    archivee_le: fiche.archiveeLe,
    statut: statutDe ? statutDe(fiche) : null,
  };
}

function verifierType(db: Sql, type: string): { prefixe: string } {
  const ligne = db.prepare('SELECT prefixe FROM types WHERE code = ?').get(type) as
    | { prefixe: string }
    | undefined;
  if (!ligne) throw new SaisieInvalide('Ce type n’existe pas.', { type: 'Ce type n’existe pas.' });
  return ligne;
}

/** « Presse » et « presse », « Été » et « été » : le même nom. SQLite ne compare ainsi que les lettres sans accent. */
export function trouverNom(db: Sql, table: 'etiquettes' | 'supports', nom: string): number | null {
  const exact = db.prepare(`SELECT id FROM ${table} WHERE nom = ?`).get(nom) as { id: number } | undefined;
  if (exact) return exact.id;
  // Sans lettre accentuée, la réponse de SQLite suffit.
  if (/^[\x20-\x7e]*$/.test(nom)) return null;
  const tous = db.prepare(`SELECT id, nom FROM ${table}`).all() as { id: number; nom: string }[];
  return tous.find((t) => cleDeNom(t.nom) === cleDeNom(nom))?.id ?? null;
}

/** Écrit les listes d'une fiche et son index de recherche. */
function ecrireListes(db: Sql, id: number, fiche: Fiche): void {
  for (const table of ['dependances', 'reponses_requises', 'personnes', 'fiche_publics', 'fiche_etiquettes', 'fiche_supports']) {
    db.prepare(`DELETE FROM ${table} WHERE fiche_id = ?`).run(id);
  }
  const cibles = (table: string, numeros: string[]) => {
    const insertion = db.prepare(`INSERT INTO ${table} (fiche_id, cible, position) VALUES (?, ?, ?)`);
    numeros.forEach((n, i) => insertion.run(id, n, i));
  };
  cibles('dependances', fiche.dependances);
  cibles('reponses_requises', fiche.reponsesRequises);
  fiche.personnes.forEach((p, i) =>
    db
      .prepare('INSERT INTO personnes (fiche_id, position, nom, accord_ecrit, piece) VALUES (?, ?, ?, ?, ?)')
      .run(id, i, p.nom, Number(p.accordEcrit), p.piece),
  );
  fiche.publics.forEach((p, i) =>
    db.prepare('INSERT INTO fiche_publics (fiche_id, public, position) VALUES (?, ?, ?)').run(id, p, i),
  );
  const nommes = (table: 'etiquettes' | 'supports', liaison: string, colonne: string, noms: string[]) =>
    noms.forEach((nom, i) => {
      const cible = trouverNom(db, table, nom) ?? db.prepare(`INSERT INTO ${table} (nom) VALUES (?)`).run(nom).lastInsertRowid;
      db.prepare(`INSERT OR IGNORE INTO ${liaison} (fiche_id, ${colonne}, position) VALUES (?, ?, ?)`).run(id, cible, i);
    });
  nommes('etiquettes', 'fiche_etiquettes', 'etiquette_id', fiche.etiquettes);
  nommes('supports', 'fiche_supports', 'support_id', fiche.supports);

  db.prepare('DELETE FROM recherche WHERE rowid = ?').run(id);
  db.prepare(
    `INSERT INTO recherche (rowid, numero, titre, titre_public, resume, source, auteur, texte, etiquettes)
     VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)`,
  ).run(
    id,
    fiche.numero,
    fiche.titre,
    fiche.titrePublic ?? '',
    fiche.resume,
    fiche.source ?? '',
    fiche.auteur ?? '',
    [...fiche.versions].sort((a, b) => a.numero - b.numero).at(-1)?.textePublic ?? '',
    fiche.etiquettes.join(' '),
  );
}

function ajouterVersions(db: Sql, id: number, versions: Version[]): void {
  const insertion = db.prepare(
    `INSERT INTO versions (fiche_id, numero, texte_public, creee_le, creee_par, validee_le, validee_par, image)
     VALUES (?, ?, ?, ?, ?, ?, ?, ?)`,
  );
  for (const v of versions) {
    insertion.run(id, v.numero, v.textePublic, v.creeeLe, v.creeePar, v.valideeLe, v.valideePar, v.image ?? null);
  }
}

/** Le numéro suivant, pris dans la transaction d'écriture. */
function prendreNumero(db: Sql, prefixe: string): string {
  const existe = db.prepare('SELECT 1 FROM fiches WHERE numero = ?');
  for (;;) {
    const { dernier } = db
      .prepare(
        `INSERT INTO compteurs (prefixe, dernier) VALUES (?, 1)
         ON CONFLICT (prefixe) DO UPDATE SET dernier = dernier + 1 RETURNING dernier`,
      )
      .get(prefixe) as { dernier: number };
    const numero = `${prefixe}-${String(dernier).padStart(4, '0')}`;
    // Un numéro importé peut déjà occuper la place.
    if (!existe.get(numero)) return numero;
  }
}

/** Un numéro importé avec notre forme avance le compteur, pour ne pas le redonner. */
function reserverNumero(db: Sql, numero: string): void {
  const forme = /^(.+)-(\d{4,15})$/.exec(numero);
  if (!forme) return;
  const [, prefixe, chiffres] = forme;
  if (!db.prepare('SELECT 1 FROM types WHERE prefixe = ?').get(prefixe)) return;
  db.prepare(
    `INSERT INTO compteurs (prefixe, dernier) VALUES (?, 0) ON CONFLICT (prefixe) DO NOTHING`,
  ).run(prefixe);
  db.prepare('UPDATE compteurs SET dernier = max(dernier, ?) WHERE prefixe = ?').run(Number(chiffres), prefixe);
}

/** Refuse à l'assistant un lien vers une fiche qu'il ne voit pas. Même réponse si elle n'existe pas. */
function verifierCibles(ecriture: Ecriture, champ: string, cibles: string[]): void {
  const { role } = ecriture.session.compte;
  if (role === 'proprietaire') return;
  const visibles = numerosVisibles(ecriture.db, role, cibles);
  const inconnue = cibles.find((n) => !visibles.has(n));
  if (inconnue) {
    const message = `La fiche ${inconnue} est introuvable.`;
    throw new SaisieInvalide(message, { [champ]: message });
  }
}

export type NouvelleFiche = Partial<Omit<Fiche, 'numero' | 'allumee' | 'allumeeLe' | 'eteinteLe'>> &
  Pick<Fiche, 'type' | 'titre'> & { numero?: string };

/**
 * Crée une fiche. Elle naît toujours éteinte.
 * Seul le propriétaire impose un numéro (import) ou garde des validations.
 */
export function creerFiche(ecriture: Ecriture, saisie: NouvelleFiche): FicheLue {
  exigerEcriture(ecriture);
  const { db, maintenant } = ecriture;
  const proprietaire = ecriture.session.compte.role === 'proprietaire';
  if (saisie.numero !== undefined && !proprietaire) throw new Interdit();

  const provisoire = schemas.valider(schemas.fiche, {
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
    dependances: [],
    reponsesRequises: [],
    signal: null,
    risque: null,
    supports: [],
    rappelLe: null,
    versions: [],
    archiveeLe: null,
    premiereConfirmationLe: null,
    ...saisie,
    niveau: (proprietaire && saisie.niveau) || 'eteint',
    partageeAvecAssistant: proprietaire && (saisie.partageeAvecAssistant ?? false),
    numero: saisie.numero ?? 'A-PRENDRE',
    allumee: false,
    allumeeLe: null,
    eteinteLe: null,
  }) as Fiche;

  if (!proprietaire) {
    if (provisoire.archiveeLe || provisoire.premiereConfirmationLe) throw new Interdit();
    if (provisoire.versions.some((v) => v.valideeLe || v.valideePar)) throw new Interdit();
    verifierCibles(ecriture, 'dependances', provisoire.dependances);
    verifierCibles(ecriture, 'reponsesRequises', provisoire.reponsesRequises);
  }

  const { prefixe } = verifierType(db, provisoire.type);
  let numero = saisie.numero;
  if (numero === undefined) numero = prendreNumero(db, prefixe);
  else {
    if (db.prepare('SELECT 1 FROM fiches WHERE numero = ?').get(numero)) {
      throw new SaisieInvalide(`Le numéro ${numero} existe déjà.`, { numero: 'Ce numéro existe déjà.' });
    }
    reserverNumero(db, numero);
  }
  const fiche = { ...provisoire, numero };
  const valeurs = {
    ...colonnes(fiche, ecriture.base.statutDe),
    numero,
    revision: 1,
    cree_le: maintenant,
    modifie_le: maintenant,
  };
  const noms = Object.keys(valeurs);
  const id = Number(
    db
      .prepare(`INSERT INTO fiches (${noms.join(', ')}) VALUES (${noms.map((n) => `@${n}`).join(', ')})`)
      .run(valeurs).lastInsertRowid,
  );
  ajouterVersions(db, id, fiche.versions);
  ecrireListes(db, id, fiche);
  ecriture.noter(numero, { geste: 'creation' });
  return lireFiche(ecriture, numero)!;
}

const identique = (a: unknown, b: unknown) => JSON.stringify(a) === JSON.stringify(b);
/** « Pas d'image » a deux écritures, absente ou `null` : une seule est comparée. */
const versionEcrite = ({ image, ...v }: Version) => ({ ...v, image: image ?? null });

const RESERVE_AU_PROPRIETAIRE = [
  'niveau',
  'allumee',
  'allumeeLe',
  'eteinteLe',
  'premiereConfirmationLe',
  'partageeAvecAssistant',
  'archiveeLe',
] as const;

/** Ces champs partent dans l'export : sur une fiche allumée, les changer publie. */
const VISIBLE_DEHORS = [
  'type',
  'titrePublic',
  'auteur',
  'dateEvenement',
  'lien',
  'droits',
  'personnes',
  'publics',
  'supports',
  'dependances',
  'reponsesRequises',
] as const;

/** Ce que l'assistant enregistre : on remet ce qu'il ne voit pas, on refuse ce qu'il ne peut pas faire. */
function limiterAssistant(ecriture: Ecriture, stockee: Fiche, vue: Fiche, recue: Fiche): Fiche {
  verifierCibles(ecriture, 'dependances', recue.dependances);
  if (stockee.partageeAvecAssistant) verifierCibles(ecriture, 'reponsesRequises', recue.reponsesRequises);
  const cachees = (tout: string[], vues: string[]) => tout.filter((n) => !vues.includes(n));
  const fusionner = (champ: 'dependances' | 'reponsesRequises') =>
    identique(recue[champ], vue[champ])
      ? stockee[champ]
      : [...recue[champ], ...cachees(stockee[champ], vue[champ])];
  const fiche: Fiche = {
    ...recue,
    dependances: fusionner('dependances'),
    reponsesRequises: stockee.partageeAvecAssistant ? fusionner('reponsesRequises') : stockee.reponsesRequises,
    risque: stockee.partageeAvecAssistant ? recue.risque : stockee.risque,
  };
  if (RESERVE_AU_PROPRIETAIRE.some((c) => !identique(fiche[c], stockee[c]))) {
    throw new Interdit('Seul le propriétaire peut faire ce changement.');
  }
  if (stockee.allumee && VISIBLE_DEHORS.some((c) => !identique(fiche[c], stockee[c]))) {
    throw new Interdit('Cette fiche est allumée. Seul le propriétaire peut changer ce qui est visible dehors.');
  }
  for (const v of fiche.versions) {
    const avant = stockee.versions.find((x) => x.numero === v.numero);
    if (v.valideeLe !== (avant?.valideeLe ?? null) || v.valideePar !== (avant?.valideePar ?? null)) {
      throw new Interdit('Seul le propriétaire valide les mots.');
    }
  }
  return fiche;
}

/**
 * Enregistre une fiche lue à la révision donnée. Si elle a changé depuis : `Conflit`.
 * `groupe` relie les allumages d'un lancement groupé.
 */
export function enregistrerFiche(
  ecriture: Ecriture,
  recue: Fiche,
  revisionAttendue: number,
  options: { groupe?: string } = {},
): FicheLue {
  exigerEcriture(ecriture);
  const { db, maintenant, session } = ecriture;
  const validee = schemas.valider(schemas.fiche, recue) as Fiche;
  const vue = lireFiche(ecriture, validee.numero);
  if (!vue) throw new Introuvable();
  if (vue.revision !== revisionAttendue) throw new Conflit();
  const ligne = db.prepare('SELECT * FROM fiches WHERE numero = ?').get(validee.numero) as LigneFiche;
  const { id, fiche: stockee } = assembler(db, [ligne])[0]!;
  const fiche =
    session.compte.role === 'proprietaire' ? validee : limiterAssistant(ecriture, stockee, vue.fiche, validee);
  verifierType(db, fiche.type);

  const nouvelles: Version[] = [];
  const modifier = db.prepare(
    `UPDATE versions SET texte_public = ?, creee_le = ?, creee_par = ?, validee_le = ?, validee_par = ?, image = ?
     WHERE fiche_id = ? AND numero = ?`,
  );
  if (stockee.versions.some((a) => !fiche.versions.some((v) => v.numero === a.numero))) {
    throw new SaisieInvalide('Une version ne se supprime pas.');
  }
  for (const v of fiche.versions) {
    const avant = stockee.versions.find((x) => x.numero === v.numero);
    if (!avant) nouvelles.push(v);
    else if (!identique(versionEcrite(avant), versionEcrite(schemas.version.parse(v)))) {
      if (avant.valideeLe) throw new SaisieInvalide('Une version validée ne change pas.');
      modifier.run(v.textePublic, v.creeeLe, v.creeePar, v.valideeLe, v.valideePar, v.image ?? null, id, v.numero);
    }
  }
  ajouterVersions(db, id, nouvelles);

  const valeurs = colonnes(fiche, ecriture.base.statutDe);
  const { changes } = db
    .prepare(
      `UPDATE fiches SET ${Object.keys(valeurs)
        .map((n) => `${n} = @${n}`)
        .join(', ')}, revision = revision + 1, modifie_le = @maintenant
       WHERE id = @id AND revision = @revision`,
    )
    .run({ ...valeurs, maintenant, id, revision: revisionAttendue });
  if (changes !== 1) throw new Conflit();
  ecrireListes(db, id, fiche);
  if (fiche.allumee && !stockee.allumee) {
    db.prepare('INSERT INTO allumages (fiche_id, le, par, groupe) VALUES (?, ?, ?, ?)').run(
      id,
      maintenant,
      session.compte.identifiant,
      options.groupe ?? null,
    );
  }
  const champs = (Object.keys(fiche) as (keyof Fiche)[]).filter((c) => !identique(fiche[c], stockee[c]));
  ecriture.noter(fiche.numero, { champs, revision: revisionAttendue + 1 });
  return lireFiche(ecriture, fiche.numero) ?? { ...vue, fiche, revision: revisionAttendue + 1 };
}
