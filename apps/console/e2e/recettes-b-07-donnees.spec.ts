/** Recettes B, scénario 7 : imports, fichiers abîmés ou hostiles, copie chiffrée, restauration. */
import { readFileSync } from 'node:fs';
import path from 'node:path';
import type { Page } from '@playwright/test';
import { APPLICATION } from './chemins';
import { expect, regarder, test } from './commun';

const PHRASE = 'une phrase inventée pour la copie';
const EXEMPLE = path.join(APPLICATION, '../../docs/exemples/activation-v4.json');
/** Rien de tout cela ne doit s'afficher à l'écran. */
const TECHNIQUE = /SQLite|SQLITE|TypeError|SyntaxError|undefined|\bnull\b|Unexpected|stack|NaN|\[object/;

async function telecharger(page: Page, bouton: string): Promise<Buffer> {
  const [fichier] = await Promise.all([page.waitForEvent('download'), page.getByRole('button', { name: bouton }).click()]);
  return readFileSync(await fichier.path());
}

async function exportPublic(page: Page): Promise<{ elements: { numero: string; titre: string | null; texte: string }[] }> {
  await page.goto('/donnees');
  return JSON.parse((await telecharger(page, 'Exporter le public')).toString());
}

async function deposer(page: Page, nom: string, contenu: Buffer | string) {
  await page.goto('/donnees/importer');
  await page.getByLabel('Fichier à importer').setInputFiles({
    name: nom,
    mimeType: 'application/octet-stream',
    buffer: Buffer.from(contenu),
  });
  await page.getByRole('button', { name: 'Voir l’aperçu' }).click();
}

test.describe('une fiche allumée', () => {
  const NUMERO = 'VID-0001';
  const colonnes: [string, string][] = [
    ['titre_public', 'Un autre titre montré'],
    ['texte_public', 'Camille Exemple dit tout autre chose.'],
    ['auteur', 'Claude Fictif'],
    ['lien', 'https://exemple.test/autre'],
    ['supports', 'presse'],
    ['publics', 'grand_public'],
    ['resume', 'Résumé qui ne sort jamais.'],
  ];
  for (const [colonne, valeur] of colonnes) {
    test(`« Remplacer » (${colonne}) la laisse éteinte : ses nouveaux mots ne sortent pas`, async ({ page, entrerComme }) => {
      await entrerComme('proprietaire');
      const avant = await exportPublic(page);
      expect(avant.elements.map((e) => e.numero)).toEqual([NUMERO]);

      await deposer(page, 'corrige.csv', `numero;${colonne}\r\n${NUMERO};${valeur}\r\n`);
      await expect(page.getByText(`elles seront éteintes si vous les remplacez : ${NUMERO}`)).toBeVisible();
      await page.getByLabel(new RegExp(`Remplacer ${NUMERO}`)).check();
      await expect(page.getByText(/allumée → éteinte/)).toBeVisible();
      await page.getByRole('button', { name: 'Importer 1 fiche' }).click();
      await expect(page.getByText('Import terminé : 1 fiche remplacée. Rien n’est allumé.')).toBeVisible();

      expect((await exportPublic(page)).elements).toEqual([]);
      await page.goto(`/fiches/${NUMERO}`);
      await expect(page.getByRole('heading', { name: 'Allumée', exact: true })).toHaveCount(0);
    });
  }

  test('« Remplacer » non coché : elle reste allumée, avec exactement les mêmes mots', async ({ page, entrerComme }) => {
    await entrerComme('proprietaire');
    const avant = await exportPublic(page);
    await deposer(page, 'corrige.csv', `numero;titre_public\r\n${NUMERO};Un autre titre\r\n`);
    await expect(page.getByText('Rien à importer.')).toBeVisible();
    expect((await exportPublic(page)).elements).toEqual(avant.elements);
  });

  test('copie, extinction, restauration : elle reste éteinte', async ({ page, entrerComme }) => {
    await entrerComme('proprietaire');
    await page.goto('/donnees');
    await page.getByLabel('Phrase secrète').fill(PHRASE);
    await page.getByLabel('La même phrase, encore').fill(PHRASE);
    const copie = await telecharger(page, 'Créer la copie');

    await page.goto(`/fiches/${NUMERO}`);
    await page.getByRole('button', { name: 'Éteindre' }).click();
    await expect(page.getByText('Fiche éteinte.')).toBeVisible();

    await page.goto('/donnees/restaurer');
    await page.getByLabel('Fichier de la copie').setInputFiles({ name: 'c', mimeType: 'application/octet-stream', buffer: copie });
    await page.getByLabel('Phrase secrète').fill(PHRASE);
    await page.getByRole('button', { name: 'Voir son contenu' }).click();
    await expect(page.getByRole('heading', { name: 'Ce que contient cette copie' })).toBeVisible();
    await expect(page.getByRole('main')).toContainText(NUMERO);
    await regarder(page, 'recettes-b-restaurer-eteinte');
    await page.getByLabel('Pour confirmer, tapez RESTAURER').fill('RESTAURER');
    await page.getByRole('button', { name: 'Remplacer mes données' }).click();
    await expect(page).toHaveURL(/connexion/);

    // Les sessions sont fermées : une nouvelle connexion par l'écran.
    await page.getByLabel('Identifiant').fill('proprietaire');
    await page.getByLabel('Mot de passe').fill('une phrase inventée pour les essais');
    await page.getByRole('button', { name: 'Se connecter' }).click();
    await expect(page.getByRole('navigation', { name: 'Menu principal' })).toBeVisible();
    expect((await exportPublic(page)).elements).toEqual([]);
  });
});

test.describe('console vide', () => {
  test.use({ fiches: 0 });

  test('les trois formats : activation, tableau, puis export complet relu', async ({ page, entrerComme }) => {
    await entrerComme('proprietaire');
    await deposer(page, 'activation.json', readFileSync(EXEMPLE));
    await page.getByRole('button', { name: 'Importer 5 fiches' }).click();
    await expect(page.getByText('5 fiches ajoutées. Rien n’est allumé.')).toBeVisible();

    await deposer(page, 'tableau.csv', '﻿numero;type;titre;texte_public\r\nZ-01;video;Ligne fictive;Été, œuvre et 🎉.\r\nZ-02;video;=1+1;\r\n');
    await page.getByRole('button', { name: 'Importer 2 fiches' }).click();
    await expect(page.getByText('2 fiches ajoutées.')).toBeVisible();

    await page.goto('/donnees');
    const complet = await telecharger(page, 'Exporter tout');
    expect(JSON.parse(complet.toString()).fiches).toHaveLength(7);
    const tableau = (await telecharger(page, 'Tableau pour tableur')).toString();
    expect(tableau).toContain('Été, œuvre et 🎉.');
    // Une formule de tableur sort neutralisée.
    expect(tableau).toContain('"\'=1+1"');

    // Le même export relu : tout est déjà là.
    await deposer(page, 'complet.json', complet);
    await expect(page.getByText('Rien à importer.')).toBeVisible();
    await regarder(page, 'recettes-b-import-relu');
  });

  const hostiles: [string, Buffer | string][] = [
    ['octets au hasard', Buffer.from(Array.from({ length: 4096 }, (_, i) => (i * 197 + 131) % 256))],
    ['JSON coupé', '{"format":"export-complet","fiches":['],
    ['JSON trop imbriqué', `{"version":4,"elements":${'['.repeat(20_000)}${']'.repeat(20_000)}}`],
    ['clé dangereuse', '{"version":4,"elements":[{"__proto__":{"x":1}}]}'],
    ['format inconnu', '{"format":"autre"}'],
    ['mauvaises valeurs', '{"version":4,"elements":[{"id":1,"niveau":"x","titre":null}]}'],
    ['guillemet jamais fermé', 'numero;titre\r\nA-1;"sans fin'],
    ['tableau sans numéro', 'titre;niveau\r\nx;ouvert\r\n'],
    ['export complet mal formé', '{"format":"export-complet","version":1,"fiches":"non"}'],
    ['numéro en chemin', 'numero;type;titre\r\n../../etc/passwd;video;x\r\n'],
  ];
  for (const [nom, contenu] of hostiles) {
    test(`fichier hostile : ${nom}`, async ({ page, entrerComme, serveur }) => {
      await entrerComme('proprietaire');
      await deposer(page, 'x', contenu);
      // La réponse est là : un aperçu, ou un refus dans la page (pas l'annonceur toujours présent).
      const refus = page.getByRole('main').getByRole('alert');
      await expect(page.getByRole('heading', { name: /^Aperçu/ }).or(refus).first()).toBeVisible();
      await expect(page.getByRole('button', { name: 'Voir l’aperçu' })).toBeEnabled();
      await expect(page.getByRole('button', { name: /^Importer \d/ })).toHaveCount(0);
      expect(await page.getByRole('main').innerText()).not.toMatch(TECHNIQUE);
      await regarder(page, `recettes-b-hostile-${hostiles.findIndex((h) => h[0] === nom)}`);
      await page.goto('/bibliotheque');
      await expect(page.getByText('Aucune fiche pour l’instant')).toBeVisible();
      expect(serveur.sortie()).not.toMatch(/Error/);
    });
  }

  test('du code dans un titre reste du texte', async ({ page, entrerComme }) => {
    await entrerComme('proprietaire');
    let alerte = false;
    page.on('dialog', (d) => ((alerte = true), d.dismiss()));
    await deposer(page, 'x.csv', 'numero;type;titre\r\nH-1;video;"<img src=x onerror=alert(1)><script>alert(2)</script>"\r\n');
    await page.getByRole('button', { name: 'Importer 1 fiche' }).click();
    await expect(page.getByText('1 fiche ajoutée.')).toBeVisible();
    await page.goto('/fiches/H-1');
    await expect(page.getByRole('heading', { level: 1 })).toContainText('<script>alert(2)</script>');
    expect(alerte).toBe(false);
  });

  test('copie chiffrée : mauvaise phrase, fichier coupé, fichier étranger', async ({ page, entrerComme }) => {
    await entrerComme('proprietaire');
    await page.goto('/donnees');
    await page.getByLabel('Phrase secrète').fill(PHRASE);
    await page.getByLabel('La même phrase, encore').fill(PHRASE);
    const copie = await telecharger(page, 'Créer la copie');
    const essais: [Buffer, string][] = [
      [copie, 'une phrase qui n’est pas la bonne'],
      [copie.subarray(0, Math.floor(copie.length / 2)), PHRASE],
      [Buffer.from('CONSCOPI mais rien d’autre'), PHRASE],
      [readFileSync(EXEMPLE), PHRASE],
    ];
    for (const [contenu, phrase] of essais) {
      await page.goto('/donnees/restaurer');
      await page.getByLabel('Fichier de la copie').setInputFiles({ name: 'c', mimeType: 'application/octet-stream', buffer: contenu });
      await page.getByLabel('Phrase secrète').fill(phrase);
      await page.getByRole('button', { name: 'Voir son contenu' }).click();
      await expect(page.getByRole('main').getByRole('alert').first()).toBeVisible();
      await expect(page.getByRole('heading', { name: 'Ce que contient cette copie' })).toHaveCount(0);
      expect(await page.getByRole('main').innerText()).not.toMatch(TECHNIQUE);
    }
    await regarder(page, 'recettes-b-copie-refusee');
  });
});
