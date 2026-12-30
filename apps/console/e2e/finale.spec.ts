/** Relecture finale : ce que les recettes n'avaient pas joué par l'écran. Données fictives. */
import { execFileSync } from 'node:child_process';
import { readFileSync } from 'node:fs';
import { request } from 'node:http';
import { createServer } from 'node:https';
import path from 'node:path';
import type { Page } from '@playwright/test';
import type { Fiche, Niveau } from '@console/noyau';
import Database from 'better-sqlite3';
import {
  adresse, ajouter, allumer, archiver, eteindre, exporter, expect, jour, lireBase, niveau, regarder, seConnecter, test,
} from './recettes-a-outils';

const alerte = (page: Page) => page.getByRole('main').getByRole('alert');

function ecrireBase(dossier: string, sql: string, ...valeurs: unknown[]) {
  const db = new Database(path.join(dossier, 'console.sqlite'));
  try {
    db.pragma('busy_timeout = 5000');
    db.prepare(sql).run(...valeurs);
  } finally {
    db.close();
  }
}

test.describe('console sans fiche', () => {
  test.use({ fiches: 0 });

  test('74 fiches éteintes importées par l’écran : 0 allumée, 1 validée, rien dans l’export', async ({ page, serveur, entrerComme }) => {
    const NIVEAUX: Niveau[] = ['ouvert', 'eteint', 'plus_tard', 'jamais'];
    const types = [
      { code: 'preuve', nom: 'Preuve', prefixe: 'PRV', ordre: 12, actif: true },
      { code: 'atelier', nom: 'Atelier', prefixe: 'ATE', ordre: 13, actif: true },
      { code: 'lettre-ouverte', nom: 'Lettre ouverte', prefixe: 'LET', ordre: 14, actif: true },
    ];
    const fiches = Array.from({ length: 74 }, (_, i): Fiche => {
      const type = types[i % 3]!;
      return {
        numero: `${type.prefixe}-${String(i + 1).padStart(4, '0')}`, type: type.code, titre: `Fiche fictive ${i + 1}`,
        titrePublic: `Titre fictif ${i + 1}`, resume: '', source: null, auteur: 'Camille Exemple', dateEvenement: null, lien: null,
        droits: { contenuDeTiers: false, titulaire: null, usagePermis: null, piece: null, finLe: null },
        personnes: [], publics: ['medias'], etiquettes: ['essai'], niveau: NIVEAUX[i % 4]!, allumee: false, allumeeLe: null,
        eteinteLe: null, premiereConfirmationLe: null, dependances: [], reponsesRequises: [], signal: null, risque: null,
        supports: ['site'], rappelLe: null, partageeAvecAssistant: false, archiveeLe: null,
        versions: [{
          numero: 1, textePublic: `Mots inventés numéro ${i + 1}.`, creeeLe: '2026-01-05T09:00:00.000Z', creeePar: 'camille',
          valideeLe: i === 0 ? '2026-01-06T09:00:00.000Z' : null, valideePar: i === 0 ? 'camille' : null,
        }],
      };
    });
    const complet = { format: 'export-complet', version: 1, exporteLe: '2026-01-07T09:00:00.000Z', fiches, usages: [], journal: [], types, reglages: {} };

    await entrerComme('proprietaire');
    await page.goto('/donnees/importer');
    await page.getByLabel('Fichier à importer').setInputFiles({ name: 'x.json', mimeType: 'application/json', buffer: Buffer.from(JSON.stringify(complet)) });
    await page.getByLabel('Garder les validations du fichier').check();
    await page.getByRole('button', { name: 'Voir l’aperçu' }).click();
    await expect(page.getByRole('heading', { name: 'Aperçu : 74 nouvelles, 0 déjà là' })).toBeVisible();
    await regarder(page, 'finale-import-74');
    await page.getByRole('button', { name: 'Importer 74 fiches' }).click();
    await expect(page.getByText('Import terminé : 74 fiches ajoutées. Rien n’est allumé.')).toBeVisible();

    const compte = (sql: string) => lireBase(serveur.dossier, (db) => db.prepare(sql).pluck().get());
    expect(compte('SELECT count(*) FROM fiches')).toBe(74);
    expect(compte('SELECT count(*) FROM fiches WHERE allumee = 1')).toBe(0);
    expect(compte('SELECT count(DISTINCT fiche_id) FROM versions WHERE validee_le IS NOT NULL')).toBe(1);
    expect(compte("SELECT count(*) FROM types WHERE code IN ('atelier','lettre-ouverte')")).toBe(2);
    const { elements, texte } = await exporter(page);
    expect(elements).toEqual([]);
    expect(texte).not.toMatch(/fictif|inventés/);
    await page.goto('/');
    await expect(page.getByRole('main')).toContainText('0 Allumées');
    await regarder(page, 'finale-aujourdhui-74');
  });

  test('éteindre : l’écran dit que le site en ligne ne change pas ; archiver puis désarchiver ne rallume rien', async ({ page, entrerComme }) => {
    await entrerComme('proprietaire');
    const numero = await ajouter(page, { titre: 'Aller et retour' });
    await allumer(page, numero);
    await eteindre(page, numero);
    await expect(page.getByText(/Un site déjà en ligne ne change pas tout seul/)).toBeVisible();
    await regarder(page, 'finale-eteinte');
    await archiver(page, numero);
    await page.getByRole('button', { name: 'Désarchiver' }).click();
    await page.getByRole('dialog').getByRole('button', { name: 'Oui, désarchiver' }).click();
    await expect(page.getByText('Fiche désarchivée. Elle est éteinte.')).toBeVisible();
    await expect(page.getByRole('heading', { name: 'Pas allumée' })).toBeVisible();
    await regarder(page, 'finale-desarchivee');
    expect((await exporter(page)).elements).toEqual([]);
  });

  test('droits expirés : « Aujourd’hui » rappelle que le site déjà en ligne ne change pas', async ({ page, entrerComme, horloge }) => {
    await entrerComme('proprietaire');
    const numero = await ajouter(page, { titre: 'Droits courts', finDesDroits: jour(1) });
    await allumer(page, numero);
    horloge.jours(3);
    await seConnecter(page);
    await expect(page.getByRole('heading', { name: 'Allumées, mais retenues' })).toBeVisible();
    await expect(page.locator('#retenues')).toContainText('Un site déjà en ligne ne change pas tout seul');
    await regarder(page, 'finale-droits-expires');
  });

  test('« Confirmer une première fois » n’est proposé que s’il ne reste que cela', async ({ page, entrerComme }) => {
    await entrerComme('proprietaire');
    const numero = await ajouter(page, { titre: 'Bien plus tard', personneSansAccord: 'Dominique Essai' });
    await niveau(page, numero, 'plus tard');
    await page.goto(adresse(numero));
    await expect(page.getByText('Réglez d’abord les autres raisons.')).toBeVisible();
    await expect(page.getByRole('button', { name: 'Confirmer une première fois' })).toHaveCount(0);
    await regarder(page, 'finale-premiere-confirmation');
    await page.goto(`${adresse(numero)}/modifier`);
    await page.getByLabel('Accord écrit reçu').check();
    await page.getByRole('button', { name: 'Enregistrer' }).click();
    await expect(page.getByRole('button', { name: 'Confirmer une première fois' })).toBeVisible();
  });
});

test.describe('session finie pendant un envoi', () => {
  const finir = (dossier: string) => ecrireBase(dossier, 'DELETE FROM sessions');
  const tableau = (lignes: number) => ({
    name: 'x.csv', mimeType: 'text/csv',
    buffer: Buffer.from(`numero;type;titre\r\n${Array.from({ length: lignes }, (_, i) => `Q-${i};video;Fiche fictive ${i}\r\n`).join('')}`),
  });

  test('gros fichier : l’écran dit de se reconnecter, sans seconde zone principale', async ({ page, serveur, entrerComme }) => {
    await entrerComme('proprietaire');
    await page.goto('/donnees/importer');
    await page.getByLabel('Fichier à importer').setInputFiles(tableau(20_000));
    finir(serveur.dossier);
    await page.getByRole('button', { name: 'Voir l’aperçu' }).click();
    await expect(page.getByRole('heading', { level: 1, name: 'Reconnectez-vous' })).toBeVisible();
    await expect(page.getByRole('main')).toHaveCount(1);
    await regarder(page, 'finale-session-finie');
    await page.getByRole('link', { name: 'Se reconnecter' }).click();
    await expect(page).toHaveURL(/connexion/);
  });

  test('petit fichier : la page de connexion dit pourquoi', async ({ page, serveur, entrerComme }) => {
    await entrerComme('proprietaire');
    await page.goto('/donnees/importer');
    await page.getByLabel('Fichier à importer').setInputFiles(tableau(2));
    finir(serveur.dossier);
    await page.getByRole('button', { name: 'Voir l’aperçu' }).click();
    await expect(page.getByText('Votre session est terminée. Votre dernier geste n’a pas été fait.')).toBeVisible();
    await regarder(page, 'finale-connexion-session-finie');
  });

  test('petit formulaire coupé : le message s’affiche et la saisie reste', async ({ page, entrerComme }) => {
    await entrerComme('proprietaire');
    await page.goto('/usages');
    await page.getByText('Ajouter un lien', { exact: true }).click();
    await page.getByLabel('Fiche').fill('VID-0001');
    await page.getByLabel('Support').fill('Lettre fictive');
    await page.route('**/*', (r) => (r.request().method() === 'POST' ? r.abort('connectionreset') : r.continue()));
    await page.getByRole('button', { name: 'Enregistrer', exact: true }).click();
    await expect(alerte(page).filter({ hasText: 'La réponse n’est pas arrivée' })).toBeVisible();
    await expect(page.getByLabel('Support')).toHaveValue('Lettre fictive');
    await expect(page.getByLabel('Fiche')).toHaveValue('VID-0001');
  });
});

test('restaurer : l’écran dit combien de fiches ont été éteintes, avant et après', async ({ page, entrerComme }) => {
  await entrerComme('proprietaire');
  await page.goto('/donnees');
  const phrase = 'une phrase inventée pour la copie';
  await page.getByLabel('Phrase secrète').fill(phrase);
  await page.getByLabel('La même phrase, encore').fill(phrase);
  const [copie] = await Promise.all([page.waitForEvent('download'), page.getByRole('button', { name: 'Créer la copie' }).click()]);
  const contenu = readFileSync(await copie.path());
  await eteindre(page, 'VID-0001');

  await page.goto('/donnees/restaurer');
  await page.getByLabel('Fichier de la copie').setInputFiles({ name: 'x', mimeType: 'application/octet-stream', buffer: contenu });
  await page.getByLabel('Phrase secrète').fill(phrase);
  await page.getByRole('button', { name: 'Voir son contenu' }).click();
  await expect(page.getByText(/1 fiche allumée dans la copie arrivera éteinte/)).toBeVisible();
  await page.getByLabel('Pour confirmer, tapez RESTAURER').fill('RESTAURER');
  await page.getByRole('button', { name: 'Remplacer mes données' }).click();
  await expect(page.getByText(/Restauration faite. 1 fiche a été éteinte./)).toBeVisible();
  await regarder(page, 'finale-restauration-faite');
  await seConnecter(page);
  await expect(page.getByRole('heading', { level: 1, name: 'Aujourd’hui' })).toBeVisible();
  expect((await exporter(page)).elements).toEqual([]);
});

test('cinquante essais, tous comptes réunis : la connexion attend, puis reprend', async ({ page, serveur, horloge }) => {
  for (let i = 0; i < 50; i++) {
    ecrireBase(serveur.dossier, 'INSERT INTO essais_connexion (cle, le) VALUES (?, ?)', `compte:inconnu-${i}`, new Date().toISOString());
  }
  await seConnecter(page);
  await expect(alerte(page)).toContainText('Trop d’essais. Attendez 15 minutes.');
  horloge.avancer(16 * 60_000);
  await seConnecter(page);
  await expect(page.getByRole('heading', { level: 1, name: 'Aujourd’hui' })).toBeVisible();
});

test.describe('derrière un mandataire HTTPS', () => {
  test.use({
    ignoreHTTPSErrors: true,
    reglagesServeur: async ({}, fournir, infos) => fournir({ ORIGINE_CONSOLE: `https://localhost:${4400 + infos.parallelIndex}` }),
  });

  test('connexion, gros envoi et déconnexion avec le cookie __Host-', async ({ page, context, serveur }, infos) => {
    const [cle, certificat] = [infos.outputPath('cle.pem'), infos.outputPath('certificat.pem')];
    execFileSync('openssl', ['req', '-x509', '-newkey', 'ec', '-pkeyopt', 'ec_paramgen_curve:prime256v1', '-nodes', '-days', '2',
      '-subj', '/CN=localhost', '-keyout', cle, '-out', certificat], { stdio: 'ignore' });
    const interne = new URL(serveur.adresse);
    const mandataire = createServer({ key: readFileSync(cle), cert: readFileSync(certificat) }, (recu, rendu) => {
      const vers = request(
        { host: interne.hostname, port: interne.port, method: recu.method, path: recu.url, headers: { ...recu.headers, 'x-forwarded-proto': 'https' } },
        (r) => {
          rendu.writeHead(r.statusCode!, r.headers);
          r.pipe(rendu);
        },
      );
      vers.on('error', () => rendu.destroy());
      recu.pipe(vers);
    });
    const port = 4400 + infos.parallelIndex;
    await new Promise<void>((pret) => mandataire.listen(port, '127.0.0.1', pret));
    try {
      const dehors = `https://localhost:${port}`;
      await page.goto(`${dehors}/connexion`);
      await page.getByLabel('Identifiant').fill('proprietaire');
      await page.getByLabel('Mot de passe').fill('une phrase inventée pour les essais');
      await page.getByRole('button', { name: 'Se connecter' }).click();
      await expect(page.getByRole('heading', { level: 1, name: 'Aujourd’hui' })).toBeVisible();
      const [cookie, ...autres] = await context.cookies(dehors);
      expect(autres).toEqual([]);
      expect(cookie).toMatchObject({ name: '__Host-session', secure: true, httpOnly: true, path: '/', sameSite: 'Strict' });
      // L'ancien nom, posé par un autre service, ne vaut rien.
      const nu = await fetch(`${serveur.adresse}/bibliotheque`, { headers: { Cookie: `session=${cookie!.value}` }, redirect: 'manual' });
      expect(nu.status).toBe(307);

      await page.goto(`${dehors}/donnees/importer`);
      await page.getByLabel('Fichier à importer').setInputFiles({ name: 'x.csv', mimeType: 'text/csv', buffer: Buffer.alloc(3 * 1024 * 1024, 'x\n') });
      await page.getByRole('button', { name: 'Voir l’aperçu' }).click();
      await expect(page.getByText(/La colonne « numero » est absente|Trop de lignes/).first()).toBeVisible();

      await page.getByRole('button', { name: 'Se déconnecter' }).click();
      await expect(page).toHaveURL(/connexion/);
      expect(await context.cookies(dehors)).toEqual([]);
    } finally {
      mandataire.closeAllConnections();
      mandataire.close();
    }
  });
});
