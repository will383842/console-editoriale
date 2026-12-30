/**
 * Lot 12 : les images par l'écran. Images fabriquées ici : un ciel, un rond, deux collines.
 * Au téléphone, l'écran fait 390 points.
 */
import type { Page } from '@playwright/test';
import sharp from 'sharp';
import { choisirType, expect, regarder as controler, test } from './commun';

test.beforeEach(async ({ page }, infos) => {
  if (infos.project.name === 'telephone') await page.setViewportSize({ width: 390, height: 780 });
});

async function regarder(page: Page, nom: string) {
  await expect(page).toHaveTitle(/Console/);
  await page.evaluate(() => Promise.all([...document.images].map((i) => (i.loading = 'eager') && i.decode().catch(() => {}))));
  await controler(page, `photos-${nom}`);
}

/** Un paysage dessiné, jamais une photo. */
async function paysage(ciel: string, sol: string, largeur = 1600, hauteur = 1000) {
  const svg = `<svg xmlns="http://www.w3.org/2000/svg" width="${largeur}" height="${hauteur}" viewBox="0 0 160 100" preserveAspectRatio="none">
    <defs><linearGradient id="c" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="${ciel}"/><stop offset="1" stop-color="#fdf1d8"/></linearGradient></defs>
    <rect width="160" height="100" fill="url(#c)"/><circle cx="118" cy="30" r="13" fill="#ffd84d"/>
    <path d="M0 72 Q45 40 95 70 T160 62 V100 H0Z" fill="${sol}"/><path d="M0 88 Q60 62 160 92 V100 H0Z" fill="#20305a"/></svg>`;
  return { name: 'paysage.jpg', mimeType: 'image/jpeg', buffer: await sharp(Buffer.from(svg)).jpeg().toBuffer() };
}

const grande = (page: Page) => page.getByRole('img', { name: 'Paysage inventé' });
const source = async (page: Page, rang = 0) => (await grande(page).nth(rang).getAttribute('src'))!;

async function ajouterPhoto(page: Page) {
  await page.goto('/bibliotheque/ajouter');
  await choisirType(page, 'photo');
  await page.getByLabel('Titre de travail').fill('Paysage inventé');
  await page.getByLabel('Choisir un fichier').setInputFiles(await paysage('#5b8def', '#3f9b72'));
  await expect(page.getByRole('img', { name: 'Aperçu de l’image choisie' })).toBeVisible();
}

test.describe('une photo, du début à la fin', () => {
  test.use({ fiches: 0 });

  test('ajouter, voir en grille, valider, remplacer, retrouver l’ancienne', async ({ page, entrerComme }) => {
    await entrerComme('proprietaire');
    await ajouterPhoto(page);
    await regarder(page, 'ajouter');
    await page.getByRole('button', { name: 'Ajouter la fiche' }).click();
    await expect(page.getByRole('heading', { name: 'Texte et image en attente' })).toBeVisible();
    await expect(grande(page)).toBeVisible();
    const premiere = await source(page);
    // La place est réservée avant que l'image arrive.
    await expect(grande(page)).toHaveAttribute('width', '1600');
    await expect(grande(page)).toHaveAttribute('height', '1000');
    await regarder(page, 'en-attente');

    await page.goto('/bibliotheque');
    const vignette = page.locator(`img[src="${premiere}?taille=vignette"]`);
    await expect(vignette).toHaveAttribute('alt', '');
    await expect(vignette).toHaveAttribute('loading', 'lazy');
    await expect.poll(() => vignette.evaluate((i: HTMLImageElement) => i.naturalWidth)).toBe(480);
    await regarder(page, 'grille');
    await page.goto('/bibliotheque?vue=liste');
    await expect(vignette).toBeVisible();
    await regarder(page, 'liste');

    await page.getByRole('link', { name: 'Paysage inventé' }).click();
    await page.getByRole('button', { name: 'Valider les mots' }).click();
    await expect(page.getByRole('heading', { name: 'Texte et image validés' })).toBeVisible();

    const [recu] = await Promise.all([page.waitForEvent('download'), page.getByRole('link', { name: 'Télécharger l’image' }).click()]);
    expect(recu.suggestedFilename()).toBe('PHO-0001.webp');

    await page.getByRole('link', { name: 'Modifier la fiche' }).click();
    await expect(page.getByText('Image actuelle')).toBeVisible();
    await page.getByLabel('Choisir un fichier').setInputFiles(await paysage('#e2725b', '#8a5cb8', 900, 1200));
    await regarder(page, 'remplacer');
    await page.getByRole('button', { name: 'Enregistrer' }).click();
    await expect(page.getByRole('heading', { name: 'Texte et image en attente' })).toBeVisible();
    await expect(grande(page)).toHaveCount(2);
    expect(await source(page, 0)).not.toBe(premiere);
    expect(await source(page, 1)).toBe(premiere);
    await regarder(page, 'deux-versions');

    await page.getByRole('button', { name: 'Valider les mots' }).click();
    await expect(grande(page)).toHaveCount(1);
    const seconde = await source(page);
    await page.getByText(/Versions du texte/).click();
    await regarder(page, 'versions');
    await page.getByRole('button', { name: 'Reprendre la version 1' }).click();
    await expect(page.getByText('Ancien texte repris.')).toBeVisible();
    expect(await source(page, 0)).toBe(premiere);
    expect(await source(page, 1)).toBe(seconde);

    // Retirer : une version en attente, la validée garde son image.
    await page.getByRole('link', { name: 'Modifier la fiche' }).click();
    await page.getByLabel('Retirer l’image').check();
    await page.getByRole('button', { name: 'Enregistrer' }).click();
    await expect(page.getByText('Aucune image dans cette version.')).toBeVisible();
    expect(await source(page)).toBe(seconde);
  });

  test('une image refusée ne fait perdre aucun mot', async ({ page, entrerComme }) => {
    await entrerComme('proprietaire');
    await page.goto('/bibliotheque/ajouter');
    await choisirType(page, 'photo');
    await page.getByLabel('Titre de travail').fill('Paysage inventé');
    await page.getByLabel('Texte public').fill('Des mots à garder.');
    // Refusé à l'écran, avant tout envoi : le contenu n'est pas une image.
    await page.getByLabel('Choisir un fichier').setInputFiles({ name: 'faux.jpg', mimeType: 'image/jpeg', buffer: Buffer.from('<svg/>') });
    await expect(page.getByText('Ce fichier n’est pas une image acceptée')).toBeVisible();
    await expect(page.getByLabel('Choisir un fichier')).toHaveValue('');
    // Le début est bon, la suite non : le serveur refuse.
    await page.getByLabel('Choisir un fichier').setInputFiles({
      name: 'abime.jpg', mimeType: 'image/jpeg', buffer: Buffer.from([0xff, 0xd8, 0xff, 0xe0, 0, 4, 1, 2]),
    });
    await page.getByRole('button', { name: 'Ajouter la fiche' }).click();
    await expect(page.getByText('Cette image est abîmée ou illisible.').first()).toBeVisible();
    await expect(page.getByLabel('Titre de travail')).toHaveValue('Paysage inventé');
    await expect(page.getByLabel('Texte public')).toHaveValue('Des mots à garder.');
    // Pas d'image cassée pour un fichier illisible.
    await expect(page.getByRole('img', { name: 'Aperçu de l’image choisie' })).toHaveCount(0);
    await regarder(page, 'refus');
    await page.getByLabel('Choisir un fichier').setInputFiles(await paysage('#5b8def', '#3f9b72'));
    await page.getByRole('button', { name: 'Ajouter la fiche' }).click();
    await expect(grande(page)).toBeVisible();
  });

  test('au clavier : la zone, le fichier puis l’envoi s’atteignent', async ({ page, entrerComme }) => {
    await entrerComme('proprietaire');
    await page.goto('/bibliotheque/ajouter');
    await page.getByRole('radio', { name: 'Photo' }).focus();
    await page.keyboard.press('Space');
    await page.keyboard.press('Tab');
    await expect(page.getByLabel('Choisir un fichier')).toBeFocused();
    const boite = (await page.getByLabel('Choisir un fichier').boundingBox())!;
    expect(boite.height).toBeGreaterThanOrEqual(44);
  });

  test('glisser une image dans la zone', async ({ page, entrerComme }) => {
    await entrerComme('proprietaire');
    await page.goto('/bibliotheque/ajouter');
    await expect(page.getByRole('button', { name: 'Ajouter la fiche' })).toBeEnabled();
    const image = await paysage('#5b8def', '#3f9b72');
    const transfert = await page.evaluateHandle((contenu) => {
      const t = new DataTransfer();
      t.items.add(new File([Uint8Array.from(atob(contenu), (c) => c.charCodeAt(0))], 'glissee.jpg', { type: 'image/jpeg' }));
      return t;
    }, image.buffer.toString('base64'));
    await page.getByRole('group', { name: 'Image' }).dispatchEvent('drop', { dataTransfer: transfert });
    await expect(page.getByText('glissee.jpg')).toBeVisible();
    await expect(page.getByRole('img', { name: 'Aperçu de l’image choisie' })).toBeVisible();
  });
});

test.describe('sortie, rôles et sombre', () => {
  test.use({ fiches: 0 });

  test('préparer une sortie montre l’image validée ; le lecteur la voit sans la télécharger', async ({ page, entrerComme }) => {
    await entrerComme('proprietaire');
    await ajouterPhoto(page);
    await page.getByRole('button', { name: 'Ajouter la fiche' }).click();
    await page.getByRole('button', { name: 'Valider les mots' }).click();
    await page.getByRole('button', { name: 'Allumer', exact: true }).click();
    await page.getByRole('button', { name: 'Oui, allumer' }).click();
    await expect(page.getByRole('heading', { name: 'Allumée', exact: true })).toBeVisible();

    await page.goto('/sorties?support=site&fiche=PHO-0001');
    await expect(grande(page).or(page.getByRole('img', { name: 'Paysage inventé' }))).toBeVisible();
    await expect(page.getByRole('link', { name: 'Télécharger l’image' })).toBeVisible();
    await expect(page.getByText('Cette fiche n’a pas de texte à copier.')).toBeVisible();
    await regarder(page, 'sortie');
    await page.getByRole('button', { name: 'C’est publié' }).click();
    await expect(page.getByText('C’est noté.')).toBeVisible();

    await entrerComme('lecteur');
    await page.goto('/sorties');
    await expect(page.getByRole('img', { name: 'Image sans titre' })).toBeVisible();
    await expect(page.getByRole('link', { name: 'Télécharger l’image' })).toHaveCount(0);
    await regarder(page, 'lecteur');
  });

  test('l’assistant lit sa limite avant l’envoi, et ne voit jamais l’image d’une fiche cachée', async ({ page, entrerComme }) => {
    await entrerComme('proprietaire');
    await ajouterPhoto(page);
    await page.getByRole('button', { name: 'Ajouter la fiche' }).click();
    await expect(grande(page)).toBeVisible();
    const adresse = await source(page);
    await page.getByText('Niveau, rappel, partage, archive').click();
    await page.getByRole('button', { name: 'Passer à « plus tard »' }).click();
    await expect(page.getByText('Niveau changé.')).toBeVisible();

    await entrerComme('assistant');
    expect((await page.request.get(adresse)).status()).toBe(404);
    await page.goto('/bibliotheque/ajouter');
    await expect(page.getByText('Votre envoi entier, texte compris, est limité à 2 Mo.')).toBeVisible();
    await page.getByLabel('Choisir un fichier').setInputFiles({
      name: 'lourde.jpg', mimeType: 'image/jpeg',
      buffer: Buffer.concat([Buffer.from([0xff, 0xd8, 0xff]), Buffer.alloc(2 * 1024 * 1024)]),
    });
    await expect(page.getByText(/Cette image est trop grosse : 1,8 Mo au plus/)).toBeVisible();
    await page.context().clearCookies();
    expect((await page.request.get(adresse)).status()).toBe(404);
  });

  test('en sombre : la fiche, la grille et le formulaire sans défaut', async ({ page, entrerComme }) => {
    await page.emulateMedia({ colorScheme: 'dark' });
    await entrerComme('proprietaire');
    await ajouterPhoto(page);
    await regarder(page, 'sombre-ajouter');
    await page.getByRole('button', { name: 'Ajouter la fiche' }).click();
    await expect(grande(page)).toBeVisible();
    await regarder(page, 'sombre-fiche');
    await page.goto('/bibliotheque');
    await regarder(page, 'sombre-grille');
  });
});
