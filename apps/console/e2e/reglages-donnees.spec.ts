import { mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import path from 'node:path';
import type { Download, Page } from '@playwright/test';
import { APPLICATION } from './chemins';
import { expect, regarder, test } from './commun';

const PHRASE = 'une phrase inventée pour la copie';
const EXEMPLE = path.join(APPLICATION, '../../docs/exemples/activation-v4.json');
const dossierSite = mkdtempSync(path.join(tmpdir(), 'site-essai-'));
const SITE = path.join(dossierSite, 'export-public.json');
test.use({ reglagesServeur: { EXPORT_PUBLIC: SITE } });
test.afterAll(() => rmSync(dossierSite, { recursive: true, force: true }));

async function telecharger(page: Page, bouton: string): Promise<{ fichier: Download; contenu: Buffer }> {
  const [fichier] = await Promise.all([page.waitForEvent('download'), page.getByRole('button', { name: bouton }).click()]);
  return { fichier, contenu: readFileSync(await fichier.path()) };
}

test('exporter, copier, puis restaurer la copie', async ({ page, entrerComme }) => {
  await entrerComme('proprietaire');
  await page.goto('/donnees');
  await regarder(page, 'donnees-exporter');

  const complet = await telecharger(page, 'Exporter tout');
  expect(JSON.parse(complet.contenu.toString()).format).toBe('export-complet');
  const tableau = await telecharger(page, 'Tableau pour tableur');
  expect(tableau.contenu.toString()).toContain('"numero";"type"');
  const publicFait = await telecharger(page, 'Exporter le public');
  expect(JSON.parse(publicFait.contenu.toString()).format).toBe('export-public');
  expect(readFileSync(SITE).equals(publicFait.contenu)).toBe(true);
  await expect(page.getByText('Le fichier du site est à jour.')).toBeVisible();

  await page.getByLabel('Phrase secrète').fill(PHRASE);
  await page.getByLabel('La même phrase, encore').fill('une autre phrase, pas la même');
  await page.getByRole('button', { name: 'Créer la copie' }).click();
  await expect(page.getByText('Les deux phrases ne sont pas les mêmes.')).toBeVisible();
  await page.getByLabel('Phrase secrète').fill(PHRASE);
  await page.getByLabel('La même phrase, encore').fill(PHRASE);
  const copie = await telecharger(page, 'Créer la copie');
  expect(copie.contenu.subarray(0, 8).toString()).toBe('CONSCOPI');

  await page.goto('/donnees/restaurer');
  await regarder(page, 'donnees-restaurer');
  await page.getByLabel('Fichier de la copie').setInputFiles({ name: 'x', mimeType: 'application/octet-stream', buffer: copie.contenu });
  await page.getByLabel('Phrase secrète').fill('ce n’est pas la bonne phrase');
  await page.getByRole('button', { name: 'Voir son contenu' }).click();
  await expect(page.getByText('Phrase incorrecte ou fichier abîmé.')).toBeVisible();
  await page.getByLabel('Fichier de la copie').setInputFiles({ name: 'x', mimeType: 'application/octet-stream', buffer: copie.contenu });
  await page.getByLabel('Phrase secrète').fill(PHRASE);
  await page.getByRole('button', { name: 'Voir son contenu' }).click();
  await expect(page.getByRole('heading', { name: 'Ce que contient cette copie' })).toBeVisible();
  await regarder(page, 'donnees-restaurer-apercu');
  await page.getByLabel('Pour confirmer, tapez RESTAURER').fill('non');
  await page.getByRole('button', { name: 'Remplacer mes données' }).click();
  await expect(page.getByText('Tapez RESTAURER.')).toBeVisible();
  await page.getByLabel('Pour confirmer, tapez RESTAURER').fill('RESTAURER');
  await page.getByRole('button', { name: 'Remplacer mes données' }).click();
  await expect(page).toHaveURL(/connexion/);
  await page.goto('/donnees');
  await expect(page).toHaveURL(/connexion/);
});

test.describe('sans aucune fiche', () => {
  test.use({ fiches: 0 });
  test('importer : aperçu, puis confirmation, sans rien allumer', async ({ page, entrerComme }) => {
    await entrerComme('proprietaire');
    await page.goto('/donnees/importer');
    await regarder(page, 'donnees-importer');
    // Un gros fichier arrive entier ; un trop gros est refusé avant l'envoi.
    const gros = (mo: number) => ({ name: 'gros.csv', mimeType: 'text/csv', buffer: Buffer.alloc(mo * 1024 * 1024, 'x\n') });
    await page.getByLabel('Fichier à importer').setInputFiles(gros(15));
    await page.getByRole('button', { name: 'Voir l’aperçu' }).click();
    await expect(page.getByText(/La colonne « numero » est absente|Trop de lignes/).first()).toBeVisible();
    // Au-delà de 50 Mo, Playwright demande un vrai fichier.
    const trop = test.info().outputPath('trop.csv');
    writeFileSync(trop, Buffer.alloc(61 * 1024 * 1024, 'x\n'));
    await page.getByLabel('Fichier à importer').setInputFiles(trop);
    await expect(page.getByText('Ce fichier est trop gros : 60 Mo au plus.')).toBeVisible();
    await page.getByLabel('Fichier à importer').setInputFiles(EXEMPLE);
    await page.getByRole('button', { name: 'Voir l’aperçu' }).click();
    await expect(page.getByRole('heading', { name: 'Aperçu : 5 nouvelles, 0 déjà là' })).toBeVisible();
    await regarder(page, 'donnees-importer-apercu');
    await page.getByRole('button', { name: 'Importer 5 fiches' }).click();
    await expect(page.getByText('Import terminé : 5 fiches ajoutées. Rien n’est allumé.')).toBeVisible();

    // Le même fichier, une seconde fois : tout est déjà là.
    await page.getByRole('button', { name: 'Voir l’aperçu' }).click();
    await expect(page.getByText('Rien à importer.')).toBeVisible();

    await page.getByLabel('Fichier à importer').setInputFiles({
      name: 'corrige.csv',
      mimeType: 'text/csv',
      buffer: Buffer.from('numero;titre;niveau\r\nA-01;Élément fictif corrigé;jamais\r\n'),
    });
    await page.getByRole('button', { name: 'Voir l’aperçu' }).click();
    await page.getByLabel(/Remplacer A-01/).check();
    await expect(page.getByText(/Le niveau reste le même/)).toBeVisible();
    await regarder(page, 'donnees-importer-remplacer');
    await page.getByRole('button', { name: 'Importer 1 fiche' }).click();
    await expect(page.getByText('Import terminé : 1 fiche remplacée. Rien n’est allumé.')).toBeVisible();
  });
});

test('repartir d’une sauvegarde de la liste', async ({ page, entrerComme }) => {
  await entrerComme('proprietaire');
  await page.goto('/reglages/types');
  await page.getByLabel('Nom du type').fill('Atelier');
  await page.getByLabel('Lettres du numéro').fill('ATE');
  await page.getByRole('button', { name: 'Ajouter le type' }).click();
  await expect(page.getByText('Type ajouté.')).toBeVisible();
  await page.goto('/donnees');
  await page.getByRole('link', { name: /^Restaurer la sauvegarde/ }).first().click();
  await page.getByRole('button', { name: 'Voir son contenu' }).click();
  await expect(page.getByRole('heading', { name: 'Ce que contient cette copie' })).toBeVisible();
  await page.getByRole('button', { name: 'Annuler' }).click();
  await expect(page.getByRole('button', { name: 'Voir son contenu' })).toBeVisible();
});

test('l’assistant et le lecteur n’ont pas accès aux données', async ({ page, entrerComme }) => {
  for (const role of ['assistant', 'lecteur'] as const) {
    await entrerComme(role);
    for (const chemin of ['/donnees', '/donnees/importer', '/donnees/restaurer']) {
      expect((await page.goto(chemin))?.status()).toBe(404);
    }
  }
});
