/** Recettes, partie A : ce qui manque à commun.ts (horloge, gestes à l'écran, appels directs, lecture de la base). */
import { execFile } from 'node:child_process';
import { readFileSync, writeFileSync } from 'node:fs';
import path from 'node:path';
import { pathToFileURL } from 'node:url';
import { promisify } from 'node:util';
import type { Role } from '@console/noyau';
import type { Page } from '@playwright/test';
import Database from 'better-sqlite3';
import { APPLICATION } from './chemins';
import { MOT_DE_PASSE, choisirType, expect, ouvrirPrecisions, regarder as controler, test as commun } from './commun';

export { MOT_DE_PASSE, choisirType, expect, ouvrirPrecisions } from './commun';

/** Après une action, le titre de l'onglet est vide un instant : on l'attend avant de regarder. */
export async function regarder(page: Page, nom: string) {
  await expect(page).toHaveTitle(/Console/);
  await controler(page, nom);
}

const JOUR = 86_400_000;

export interface Horloge {
  fichier: string;
  /** Avance l'heure du serveur, à partir de l'heure réelle. */
  avancer: (ms: number) => void;
  jours: (n: number) => void;
}

export const test = commun.extend<{ horloge: Horloge }>({
  horloge: async ({}, fournir, infos) => {
    const fichier = infos.outputPath('horloge.txt');
    const avancer = (ms: number) => writeFileSync(fichier, String(ms));
    avancer(0);
    await fournir({ fichier, avancer, jours: (n) => avancer(n * JOUR) });
  },
  reglagesServeur: async ({ horloge }, fournir, infos) => {
    await fournir({
      // Une adresse file:// : Windows refuse un chemin « C:\\… » ici.
      NODE_OPTIONS: `--import ${pathToFileURL(path.join(APPLICATION, 'e2e/recettes-a-horloge.mjs')).href}`,
      HORLOGE_ESSAI: horloge.fichier,
      EXPORT_PUBLIC: infos.outputPath('export-du-serveur.json'),
    });
  },
});

/** AAAA-MM-JJ à Paris, dans `n` jours. */
export const jour = (n = 0) =>
  new Intl.DateTimeFormat('en-CA', { timeZone: 'Europe/Paris' }).format(new Date(Date.now() + n * JOUR));

// ——— Gestes à l'écran.

export async function seConnecter(page: Page, identifiant = 'proprietaire', motDePasse = MOT_DE_PASSE, code = '') {
  await page.goto('/connexion');
  await page.getByLabel('Identifiant').fill(identifiant);
  await page.getByLabel('Mot de passe').fill(motDePasse);
  if (code) {
    await page.getByText('J’ai un code sur mon téléphone').click();
    await page.getByLabel('Code de vérification').fill(code);
  }
  await page.getByRole('button', { name: 'Se connecter' }).click();
}

export interface Saisie {
  type?: string;
  titre: string;
  titrePublic?: string;
  texte?: string;
  dependances?: string;
  reponses?: string;
  /** Contenu de tiers, avec sa date de fin de droits. */
  finDesDroits?: string;
  personneSansAccord?: string;
  valider?: boolean;
}

export const adresse = (numero: string) => `/fiches/${encodeURIComponent(numero)}`;

/** Ajoute une fiche par l'écran, la valide si demandé, et rend son numéro. */
export async function ajouter(page: Page, s: Saisie): Promise<string> {
  await page.goto('/bibliotheque/ajouter');
  await choisirType(page, s.type ?? 'preuve');
  await page.getByLabel('Titre de travail').fill(s.titre);
  if (s.titrePublic || s.finDesDroits || s.personneSansAccord || s.dependances || s.reponses) await ouvrirPrecisions(page);
  if (s.titrePublic) await page.getByLabel('Titre public').fill(s.titrePublic);
  if (s.texte !== '') await page.getByLabel('Texte public').fill(s.texte ?? `Texte inventé : ${s.titre}.`);
  if (s.finDesDroits || s.personneSansAccord) await page.getByText('Droits et personnes citées').click();
  if (s.finDesDroits) {
    await page.getByLabel('Ce contenu appartient à quelqu’un d’autre').check();
    await page.getByLabel('Titulaire des droits').fill('Studio Exemple');
    await page.getByLabel('Usage permis').fill('Site');
    await page.getByLabel('Fin des droits').fill(s.finDesDroits);
  }
  if (s.personneSansAccord) await page.getByRole('textbox', { name: 'Nom', exact: true }).fill(s.personneSansAccord);
  if (s.dependances || s.reponses) await page.getByText('Liens avec d’autres fiches').click();
  if (s.dependances) await page.getByLabel('Fiches nécessaires').fill(s.dependances);
  if (s.reponses) await page.getByLabel('Réponses requises').fill(s.reponses);
  await page.getByRole('button', { name: 'Ajouter la fiche' }).click();
  await expect(page.getByText('Fiche ajoutée.')).toBeVisible();
  const numero = decodeURIComponent(new URL(page.url()).pathname.split('/')[2]!);
  if (s.valider !== false && s.texte !== '') await valider(page);
  return numero;
}

export async function valider(page: Page) {
  await page.getByRole('button', { name: 'Valider les mots' }).click();
  await expect(page.getByText('Mots validés.')).toBeVisible();
}

export async function allumer(page: Page, numero: string) {
  await page.goto(adresse(numero));
  await page.getByRole('button', { name: 'Allumer', exact: true }).click();
  await page.getByRole('dialog').getByRole('button', { name: 'Oui, allumer' }).click();
  await expect(page.getByText('Fiche allumée.')).toBeVisible();
}

export async function eteindre(page: Page, numero: string) {
  await page.goto(adresse(numero));
  await page.getByRole('button', { name: 'Éteindre' }).click();
  await expect(page.getByText('Fiche éteinte.')).toBeVisible();
}

const ouvrirReglagesDeFiche = (page: Page) => page.getByText('Niveau, rappel, partage, archive').click();

/** Change de niveau, un cran après l'autre. */
export async function niveau(page: Page, numero: string, ...crans: ('ouvert' | 'éteint' | 'plus tard' | 'jamais')[]) {
  await page.goto(adresse(numero));
  await ouvrirReglagesDeFiche(page);
  for (const cran of crans) {
    await page.getByRole('button', { name: `Passer à « ${cran} »` }).click();
    await expect(page.getByRole('heading', { name: `Niveau : ${cran}`, exact: true })).toBeAttached();
    if (!(await page.getByRole('button', { name: /^Passer à/ }).first().isVisible())) await ouvrirReglagesDeFiche(page);
  }
}

export async function archiver(page: Page, numero: string) {
  await page.goto(adresse(numero));
  await ouvrirReglagesDeFiche(page);
  await page.getByRole('button', { name: 'Archiver' }).click();
  await page.getByRole('dialog').getByRole('button', { name: 'Oui, archiver' }).click();
  await expect(page.getByText('Fiche archivée.')).toBeVisible();
}

/** « Exporter le public » par l'écran Données. Rend le fichier reçu. */
export async function exporter(page: Page) {
  await page.goto('/donnees');
  const attente = page.waitForEvent('download');
  await page.getByRole('button', { name: 'Exporter le public' }).click();
  const fichier = await (await attente).path();
  const texte = readFileSync(fichier, 'utf8');
  return { texte, elements: (JSON.parse(texte) as { elements: { numero: string; texte: string; titre: string | null }[] }).elements };
}

export const numeros = async (page: Page) => (await exporter(page)).elements.map((e) => e.numero);

// ——— Lecture de la base, pour prouver qu'un refus n'a rien écrit.

export function lireBase<T>(dossier: string, lire: (db: Database.Database) => T): T {
  const db = new Database(path.join(dossier, 'console.sqlite'), { readonly: true });
  try {
    return lire(db);
  } finally {
    db.close();
  }
}

/** Tout ce que la base garde, sauf les essais de connexion et l'heure de dernière visite. */
export function photo(dossier: string): string {
  return lireBase(dossier, (db) => {
    const tables = db
      .prepare("SELECT name FROM sqlite_master WHERE type = 'table' AND name NOT LIKE 'recherche%' AND name <> 'essais_connexion' ORDER BY name")
      .all() as { name: string }[];
    return tables
      .map(({ name }) => {
        const lignes = db.prepare(`SELECT * FROM ${name}`).all() as Record<string, unknown>[];
        if (name === 'sessions') for (const l of lignes) delete l.vue_le;
        return `${name} ${JSON.stringify(lignes)}`;
      })
      .join('\n');
  });
}

export const ficheEnBase = (dossier: string, numero: string) =>
  lireBase(dossier, (db) =>
    db.prepare('SELECT * FROM fiches WHERE numero = ?').get(numero),
  ) as { revision: number; allumee: number; niveau: string; rappel_le: string | null; archivee_le: string | null };

// ——— Appels directs des actions serveur, sans passer par l'écran.

interface Reference {
  exportedName: string;
  filename: string;
  workers: Record<string, unknown>;
}

export const ACTIONS = Object.entries(
  (
    JSON.parse(readFileSync(path.join(APPLICATION, '.next/server/server-reference-manifest.json'), 'utf8')) as {
      node: Record<string, Reference>;
    }
  ).node,
).map(([id, r]) => ({
  id,
  nom: r.exportedName,
  // Une page qui connaît l'action : « app/(prive)/usages/page » devient « /usages ».
  page:
    Object.keys(r.workers)[0]!
      .replace(/^app|\/page$/g, '')
      .replace(/\/\([^)]*\)/g, '')
      .replace('[jeton]', 'jeton-inconnu')
      .replace('[numero]', 'PRV-0001') || '/',
}));

/** Un formulaire, tel que l'action le reçoit. */
export type Champs = Record<string, string | Blob | string[]>;

/**
 * La forme d'envoi des actions de Next. `avant` : l'action reçoit (état précédent, formulaire) ;
 * `seul` : elle reçoit le formulaire seul ; `valeurs` : des valeurs simples.
 */
export type Envoi = { avant: Champs } | { seul: Champs } | { valeurs: unknown[] };

function corps(envoi: Envoi): FormData | string {
  if ('valeurs' in envoi) return JSON.stringify(envoi.valeurs);
  const [champs, racine] = 'avant' in envoi ? [envoi.avant, '[{},"$K1"]'] : [envoi.seul, '["$K1"]'];
  const f = new FormData();
  for (const [nom, valeur] of Object.entries(champs)) {
    for (const v of Array.isArray(valeur) ? valeur : [valeur]) f.append(`_1_${nom}`, v);
  }
  f.append('0', racine);
  return f;
}

export async function appeler(
  serveur: { adresse: string },
  jeton: string | null,
  nom: string,
  envoi: Envoi,
  origine = serveur.adresse,
) {
  const action = ACTIONS.find((a) => a.nom === nom);
  if (!action) throw new Error(`Action inconnue : ${nom}`);
  const reponse = await fetch(serveur.adresse + action.page, {
    method: 'POST',
    redirect: 'manual',
    headers: {
      'Next-Action': action.id,
      Accept: 'text/x-component',
      Origin: origine,
      ...(jeton ? { Cookie: `session=${jeton}` } : {}),
    },
    body: corps(envoi),
  });
  return {
    statut: reponse.status,
    vers: reponse.headers.get('x-action-redirect') ?? reponse.headers.get('location'),
    texte: await reponse.text(),
  };
}

/** Exécute un script de préparation sur la base d'essai. */
export async function preparer(dossier: string, recette: string): Promise<unknown> {
  const { stdout } = await promisify(execFile)(
    process.execPath,
    ['--import', 'tsx', 'e2e/recettes-a-preparer.ts', dossier, recette],
    { cwd: APPLICATION },
  );
  return JSON.parse(stdout || 'null');
}

export type Jetons = Record<Role, string>;
