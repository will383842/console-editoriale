/** Recettes B, scénario 10 : clavier seul, zoom à 200 %, textes très longs, accents et emoji. */
import type { Locator, Page } from '@playwright/test';
import { choisirType, expect, ouvrirPrecisions, MOT_DE_PASSE, regarder, test } from './commun';

/** Avance à la touche Tab jusqu'à la cible, en vérifiant à chaque pas que le focus se voit. */
async function atteindre(page: Page, cible: Locator, pas = 80) {
  await expect(cible).toBeVisible();
  for (let i = 0; i < pas; i++) {
    if (await cible.evaluate((e) => e === document.activeElement)) return;
    await page.keyboard.press('Tab');
    const vu = await page.evaluate(() => {
      const e = document.activeElement as HTMLElement | null;
      // Champ date : le navigateur dessine le repère sur ses cases internes (vérifié à l'image).
      if (!e || e === document.body || e.getAttribute('type') === 'date') return true;
      const s = getComputedStyle(e);
      return (s.outlineStyle !== 'none' && parseFloat(s.outlineWidth) > 0) || s.boxShadow !== 'none'
        ? true
        : `${e.tagName} ${e.getAttribute('name')} ${e.getAttribute('type')} ${e.textContent?.slice(0, 40) ?? ''}`;
    });
    expect(vu, 'focus invisible').toBe(true);
  }
  throw new Error('Cible jamais atteinte au clavier.');
}
async function appuyer(page: Page, cible: Locator, touche = 'Enter') {
  await atteindre(page, cible);
  await page.keyboard.press(touche);
}
async function saisir(page: Page, cible: Locator, texte: string) {
  await atteindre(page, cible);
  await page.keyboard.type(texte);
}

test.describe('clavier seul', () => {
  test.use({ fiches: 0 });

  test('se connecter, ajouter, valider, allumer, éteindre, sans la souris', async ({ page }) => {
    await page.goto('/connexion');
    await saisir(page, page.getByLabel('Identifiant'), 'proprietaire');
    await saisir(page, page.getByLabel('Mot de passe'), MOT_DE_PASSE);
    await appuyer(page, page.getByRole('button', { name: 'Se connecter' }));
    await appuyer(page, page.getByRole('link', { name: 'Fiches', exact: true }));
    await appuyer(page, page.getByRole('link', { name: 'Ajouter une fiche' }));
    const video = page.getByRole('radio', { name: 'Vidéo' });
    await appuyer(page, video, 'Space');
    await expect(video).toBeChecked();
    await saisir(page, page.getByLabel('Titre de travail'), 'Clavier fictif');
    await saisir(page, page.getByLabel('Texte public'), 'Camille Exemple écrit au clavier.');
    await appuyer(page, page.getByRole('button', { name: 'Ajouter la fiche' }));
    await appuyer(page, page.getByRole('button', { name: 'Valider les mots' }));
    await expect(page.getByRole('heading', { name: 'Prête à allumer' })).toBeVisible();

    // La boîte : Échap annule et rend le focus, puis on confirme.
    const allumer = page.getByRole('button', { name: 'Allumer', exact: true });
    await appuyer(page, allumer);
    const boite = page.getByRole('dialog');
    await expect(boite).toBeVisible();
    await page.keyboard.press('Escape');
    await expect(boite).toBeHidden();
    await expect(allumer).toBeFocused();
    await page.keyboard.press('Enter');
    await appuyer(page, boite.getByRole('button', { name: 'Oui, allumer' }));
    await expect(page.getByRole('heading', { name: 'Allumée', exact: true })).toBeVisible();
    await appuyer(page, page.getByRole('button', { name: 'Éteindre' }));
    await expect(page.getByText('Fiche éteinte.')).toBeVisible();
    await appuyer(page, page.getByRole('button', { name: 'Se déconnecter' }));
    await expect(page).toHaveURL(/connexion/);
  });

  test('« Aller au contenu » mène au contenu', async ({ page, entrerComme }) => {
    await entrerComme('proprietaire');
    await page.goto('/bibliotheque');
    await page.keyboard.press('Tab');
    await expect(page.getByRole('link', { name: 'Aller au contenu' })).toBeFocused();
    await page.keyboard.press('Enter');
    await expect(page.locator('#contenu')).toBeFocused();
  });
});

const ECRANS = [
  '/', '/bibliotheque', '/bibliotheque/ajouter', '/fiches/VID-0001', '/fiches/VID-0001/modifier', '/usages',
  '/sorties?support=site', '/sorties?support=site&fiche=VID-0001', '/donnees', '/donnees/importer',
  '/donnees/restaurer', '/reglages', '/reglages/comptes', '/reglages/types', '/reglages/etiquettes', '/reglages/sessions',
];

/** Rien ne dépasse, et aucun bouton ni champ n'est hors de l'écran en largeur. */
async function rienDeCoupe(page: Page, adresse: string) {
  const defauts = await page.evaluate(() => {
    const large = document.documentElement.clientWidth;
    const hors = [...document.querySelectorAll<HTMLElement>('main button, main input, main select, main textarea, main a, main h1, main h2')]
      .filter((e) => {
        const r = e.getBoundingClientRect();
        return r.width > 0 && !e.closest('dialog') && (r.right > large + 1 || r.left < -1);
      })
      .map((e) => `${e.tagName} ${(e.textContent || e.getAttribute('name') || '').slice(0, 40)}`);
    const depasse = document.documentElement.scrollWidth - large;
    return depasse > 0 ? [`la page dépasse de ${depasse} px`, ...hors] : hors;
  });
  expect(defauts, adresse).toEqual([]);
}

test('zoom à 200 % : chaque écran se lit sans défiler de côté', async ({ page, entrerComme }, infos) => {
  test.setTimeout(120_000);
  await entrerComme('proprietaire');
  const telephone = infos.project.name === 'telephone';
  // Ordinateur : 1280 px zoomé à 200 %, soit 640 px. Téléphone : texte doublé.
  if (!telephone) await page.setViewportSize({ width: 640, height: 400 });
  for (const [i, adresse] of ECRANS.entries()) {
    await page.goto(adresse);
    if (telephone) await page.evaluate(() => (document.documentElement.style.fontSize = '200%'));
    await page.screenshot({ path: `captures/${infos.project.name}-recettes-b-zoom-${i}.png`, fullPage: true });
    await rienDeCoupe(page, adresse);
  }
});

const COLLE = 'Anticonstitutionnellement'.repeat(19);
const TITRE = `Été « œuvre » 🎉👩‍👩‍👧 ${COLLE}`.slice(0, 500);
const TEXTE = `Ça déjà vu : à côté, l’œil du cœur 🎉.\nהלו مرحبا\n${COLLE}\n${'Une ligne inventée. '.repeat(2000)}`;

test('textes très longs, accents et emoji : rien n’est coupé, tout se retrouve', async ({ page, entrerComme }) => {
  test.setTimeout(120_000);
  await entrerComme('proprietaire');
  await page.goto('/bibliotheque/ajouter');
  await choisirType(page, 'video');
  await page.getByLabel('Titre de travail').fill(TITRE);
  await ouvrirPrecisions(page);
  await page.getByLabel('Titre public').fill(TITRE);
  await page.getByLabel('Texte public').fill(TEXTE);
  await page.getByLabel('Auteur').fill(COLLE);
  await page.getByLabel('Lien', { exact: true }).fill(`https://exemple.test/${'a'.repeat(1800)}`);
  await page.getByLabel('Étiquettes').fill(COLLE.slice(0, 60));
  await page.getByText('Suivi', { exact: true }).click();
  await page.getByLabel('Supports').fill(COLLE.slice(0, 60));
  await page.getByRole('button', { name: 'Ajouter la fiche' }).click();
  await expect(page.getByRole('heading', { level: 1 })).toContainText('Été « œuvre » 🎉👩‍👩‍👧');
  const adresse = page.url().split('?')[0]!;
  await rienDeCoupe(page, 'fiche longue');
  await regarder(page, 'recettes-b-longue-fiche');
  await page.getByRole('button', { name: 'Valider les mots' }).click();
  await expect(page.getByText('Mots validés.')).toBeVisible();

  await page.goto(`${adresse}/modifier`);
  await rienDeCoupe(page, 'modifier');
  await expect(page.getByLabel('Texte public')).toHaveValue(TEXTE);

  // Sans accents, avec des accents « décomposés », et en majuscules.
  for (const mot of ['ete oeuvre', 'été œuvre'.normalize('NFD'), 'ÉTÉ', 'deja coeur']) {
    await page.goto(`/bibliotheque?recherche=${encodeURIComponent(mot)}`);
    await expect(page.locator(`a[href="${new URL(adresse).pathname}"]`), mot).toBeVisible();
  }
  await page.goto('/bibliotheque?tri=recent');
  await rienDeCoupe(page, 'bibliothèque');
  await regarder(page, 'recettes-b-longue-bibliotheque');
  await page.goto('/');
  await rienDeCoupe(page, 'aujourd’hui');

  await page.goto('/donnees');
  await page.getByRole('button', { name: 'Tableau pour tableur' }).click();
  await expect(page.getByText('Tableau téléchargé.')).toBeVisible();
});

test.describe('long et allumé', () => {
  test.use({ fiches: 0 });

  test('allumer, noter une sortie et l’exporter avec des emoji', async ({ page, entrerComme }) => {
    test.setTimeout(120_000);
    await entrerComme('proprietaire');
    await page.goto('/bibliotheque/ajouter');
    await choisirType(page, 'video');
    await page.getByLabel('Titre de travail').fill(TITRE);
    await ouvrirPrecisions(page);
    await page.getByLabel('Titre public').fill(TITRE);
    await page.getByLabel('Texte public').fill(TEXTE);
    await page.getByText('Suivi', { exact: true }).click();
    await page.getByLabel('Supports').fill(COLLE.slice(0, 60));
    await page.getByRole('button', { name: 'Ajouter la fiche' }).click();
    await page.getByRole('button', { name: 'Valider les mots' }).click();
    await page.getByRole('button', { name: 'Allumer', exact: true }).click();
    const boite = page.getByRole('dialog');
    await page.screenshot({ path: `captures/${test.info().project.name}-recettes-b-longue-boite.png` });
    expect(await boite.evaluate((b) => b.scrollWidth - b.clientWidth)).toBeLessThanOrEqual(0);
    await boite.getByRole('button', { name: 'Oui, allumer' }).click();
    await expect(page.getByRole('heading', { name: 'Allumée', exact: true })).toBeVisible();

    await page.goto(`/sorties?support=${encodeURIComponent(COLLE.slice(0, 60))}`);
    await rienDeCoupe(page, 'sorties');
    await regarder(page, 'recettes-b-longue-sorties');
    await page.getByRole('link', { name: /Été « œuvre »/ }).click();
    await expect(page.getByRole('main')).toContainText('🎉');
    await rienDeCoupe(page, 'sortie choisie');
    await regarder(page, 'recettes-b-longue-sortie');
  });
});
