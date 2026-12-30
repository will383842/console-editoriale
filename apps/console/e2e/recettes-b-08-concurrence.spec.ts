/** Recettes B, scénario 8 : deux onglets, double clic, retour arrière, coupure pendant l'envoi. */
import type { Page } from '@playwright/test';
import { expect, regarder, test } from './commun';

/** Chaque envoi attend un peu : le second clic arrive avant la réponse, comme sur un réseau lent. */
async function reseauLent(page: Page) {
  await page.route('**/*', async (route) => {
    if (route.request().method() === 'POST') await new Promise((r) => setTimeout(r, 700));
    await route.continue();
  });
}
async function deuxClics(page: Page, nom: string) {
  const bouton = page.getByRole('button', { name: nom, exact: true });
  await bouton.dblclick();
}
const probleme = (page: Page) => page.getByRole('main').getByRole('alert');

async function nouvelleFiche(page: Page, titre: string) {
  await page.goto('/bibliotheque/ajouter');
  await page.getByLabel('Type').selectOption('video');
  await page.getByLabel('Titre de travail').fill(titre);
}
const compterTitre = async (page: Page, titre: string) => {
  await page.goto(`/bibliotheque?recherche=${encodeURIComponent(titre)}`);
  return page.getByRole('link', { name: new RegExp(titre) }).count();
};

test.describe('double clic', () => {
  test('ajouter une fiche n’en crée qu’une', async ({ page, entrerComme }) => {
    await entrerComme('proprietaire');
    await reseauLent(page);
    await nouvelleFiche(page, 'Doublon fictif');
    await deuxClics(page, 'Ajouter la fiche');
    await expect(page.getByRole('heading', { level: 1, name: 'Doublon fictif' })).toBeVisible();
    await page.waitForTimeout(1500);
    expect(await compterTitre(page, 'Doublon fictif')).toBe(1);
  });

  test('enregistrer un usage n’en crée qu’un', async ({ page, entrerComme }) => {
    await entrerComme('proprietaire');
    await reseauLent(page);
    await page.goto('/usages');
    await page.getByText('Ajouter un lien', { exact: true }).click();
    await page.getByLabel('Fiche').fill('VID-0001');
    await page.getByLabel('Support').fill('presse');
    await page.getByLabel('Lien (facultatif)').fill('https://exemple.test/double');
    await deuxClics(page, 'Enregistrer');
    await page.waitForTimeout(2500);
    await page.goto('/usages');
    await expect(page.locator('a[href="https://exemple.test/double"]')).toHaveCount(1);
  });

  test('valider les mots : pas de refus affiché après la réussite', async ({ page, entrerComme }) => {
    await entrerComme('proprietaire');
    await reseauLent(page);
    await nouvelleFiche(page, 'Mots fictifs');
    await page.getByLabel('Texte public').fill('Camille Exemple a tenu un atelier inventé.');
    await page.getByRole('button', { name: 'Ajouter la fiche' }).click();
    await deuxClics(page, 'Valider les mots');
    await expect(page.getByText('Mots validés.')).toBeVisible();
    await page.waitForTimeout(1500);
    await expect(probleme(page)).toHaveCount(0);
  });

  test('éteindre deux fois : la fiche est éteinte, sans erreur', async ({ page, entrerComme }) => {
    await entrerComme('proprietaire');
    await reseauLent(page);
    await page.goto('/fiches/VID-0001');
    await deuxClics(page, 'Éteindre');
    await expect(page.getByText('Fiche éteinte.')).toBeVisible();
    await page.waitForTimeout(1500);
    await expect(probleme(page)).toHaveCount(0);
  });
});

test.describe('deux onglets', () => {
  test('un geste depuis un onglet périmé est refusé', async ({ page, context, entrerComme }) => {
    await entrerComme('proprietaire');
    await page.goto('/fiches/VID-0001');
    await page.getByRole('button', { name: 'Éteindre' }).click();
    await expect(page.getByText('Fiche éteinte.')).toBeVisible();
    // La cadence bloque cette fiche : on prend une copie de travail sans allumage récent.
    await nouvelleFiche(page, 'Onglet fictif');
    await page.getByLabel('Texte public').fill('Premiers mots inventés.');
    await page.getByRole('button', { name: 'Ajouter la fiche' }).click();
    await page.getByRole('button', { name: 'Valider les mots' }).click();
    await expect(page.getByText('Mots validés.')).toBeVisible();
    const autre = await context.newPage();
    await autre.goto(page.url().split('?')[0]!);
    await autre.getByRole('link', { name: 'Modifier la fiche' }).click();
    await expect(autre).toHaveURL(/modifier/);
    await autre.getByLabel('Texte public').fill('Des mots changés entre-temps.');
    await autre.getByRole('button', { name: 'Enregistrer' }).click();
    await expect(autre.getByText('Changements enregistrés.')).toBeVisible();
    // La première page montre toujours les anciens mots : sa validation d'alors ne doit pas couvrir les nouveaux.
    await page.getByText('Niveau, rappel, partage, archive').click();
    await page.getByLabel('Rappel', { exact: false }).first().fill('2027-03-01');
    await page.getByRole('button', { name: /rappel/i }).click();
    await expect(probleme(page)).toContainText('La fiche a changé');
    await regarder(page, 'recettes-b-onglet-perime');
  });

  test('éteindre depuis un onglet périmé passe toujours', async ({ page, context, entrerComme }) => {
    await entrerComme('proprietaire');
    await page.goto('/fiches/VID-0001');
    const autre = await context.newPage();
    await autre.goto('/fiches/VID-0001/modifier');
    await autre.getByLabel('Résumé').fill('Changé ailleurs');
    await autre.getByRole('button', { name: 'Enregistrer' }).click();
    await expect(autre.getByText('Changements enregistrés.')).toBeVisible();
    await page.getByRole('button', { name: 'Éteindre' }).click();
    await expect(page.getByText('Fiche éteinte.')).toBeVisible();
  });

  test('déconnexion dans un onglet : l’autre ne peut plus rien écrire', async ({ page, context, entrerComme }) => {
    await entrerComme('proprietaire');
    await page.goto('/fiches/VID-0001');
    const autre = await context.newPage();
    await autre.goto('/bibliotheque');
    await autre.getByRole('button', { name: 'Se déconnecter' }).click();
    await expect(autre).toHaveURL(/connexion/);
    await page.getByRole('button', { name: 'Éteindre' }).click();
    await expect(probleme(page)).toContainText('Votre session est terminée');
    await page.reload();
    await expect(page).toHaveURL(/connexion/);
  });
});

test.describe('deux onglets, sans allumage récent', () => {
  test.use({ fiches: 0 });

  test('allumer des mots changés ailleurs est refusé : ce qui sort est ce qu’on a vu', async ({ page, context, entrerComme }) => {
    await entrerComme('proprietaire');
    await nouvelleFiche(page, 'Allumage fictif');
    await page.getByLabel('Texte public').fill('Les mots vus à l’écran.');
    await page.getByRole('button', { name: 'Ajouter la fiche' }).click();
    await page.getByRole('button', { name: 'Valider les mots' }).click();
    await expect(page.getByRole('heading', { name: 'Prête à allumer' })).toBeVisible();
    const autre = await context.newPage();
    await autre.goto(page.url().split('?')[0] + '/modifier');
    await autre.getByLabel('Titre public').fill('Un titre jamais montré au premier onglet');
    await autre.getByRole('button', { name: 'Enregistrer' }).click();
    await expect(autre.getByText('Changements enregistrés.')).toBeVisible();
    await page.getByRole('button', { name: 'Allumer', exact: true }).click();
    await page.getByRole('dialog').getByRole('button', { name: 'Oui, allumer' }).click();
    await expect(probleme(page)).toContainText('La fiche a changé');
    await autre.reload();
    await expect(autre.getByRole('heading', { name: 'Allumée', exact: true })).toHaveCount(0);
  });
});

test.describe('retour arrière', () => {
  test('après avoir éteint, la page d’avant montre l’état actuel', async ({ page, entrerComme }) => {
    await entrerComme('proprietaire');
    await page.goto('/bibliotheque?tri=numero');
    await page.locator('a[href="/fiches/VID-0001"]').click();
    await page.getByRole('button', { name: 'Éteindre' }).click();
    await expect(page.getByText('Fiche éteinte.')).toBeVisible();
    await page.goBack();
    await page.waitForTimeout(800);
    if (page.url().includes('/fiches/VID-0001')) {
      await expect(page.getByRole('heading', { name: 'Allumée', exact: true })).toHaveCount(0);
    }
  });

  test('après la déconnexion, rien de privé ne revient', async ({ page, entrerComme }) => {
    await entrerComme('proprietaire');
    await page.goto('/bibliotheque');
    await page.locator('a[href="/fiches/VID-0001"]').click();
    await expect(page.getByRole('heading', { level: 1, name: 'Atelier fictif 1' })).toBeVisible();
    await page.getByRole('button', { name: 'Se déconnecter' }).click();
    await expect(page).toHaveURL(/connexion/);
    for (let i = 0; i < 2; i++) {
      await page.goBack();
      await page.waitForTimeout(800);
      await expect(page.getByText('Atelier fictif 1', { exact: true })).toHaveCount(0);
    }
  });

  test('après l’ajout, revenir puis renvoyer ne se fait pas tout seul', async ({ page, entrerComme }) => {
    await entrerComme('proprietaire');
    await page.goto('/bibliotheque');
    await page.getByRole('link', { name: 'Ajouter une fiche' }).click();
    await page.getByLabel('Type').selectOption('video');
    await page.getByLabel('Titre de travail').fill('Retour fictif');
    await page.getByRole('button', { name: 'Ajouter la fiche' }).click();
    await expect(page.getByRole('heading', { level: 1, name: 'Retour fictif' })).toBeVisible();
    await page.goBack();
    await page.waitForTimeout(800);
    await page.reload();
    expect(await compterTitre(page, 'Retour fictif')).toBe(1);
  });
});

test.describe('coupure pendant l’envoi', () => {
  /** `recu` : le serveur a fait le travail, mais la réponse se perd. */
  async function couper(page: Page, recu: boolean) {
    await page.route('**/*', async (route) => {
      if (route.request().method() !== 'POST') return route.continue();
      if (recu) await route.fetch();
      await route.abort('connectionreset');
    });
  }

  for (const recu of [false, true]) {
    test(`modifier : la saisie reste, rien de faux n’est affirmé (serveur ${recu ? 'atteint' : 'non atteint'})`, async ({ page, entrerComme }) => {
      await entrerComme('proprietaire');
      await page.goto('/fiches/VID-0001/modifier');
      await page.getByLabel('Résumé').fill('Une longue saisie à ne pas perdre.');
      await couper(page, recu);
      await page.getByRole('button', { name: 'Enregistrer' }).click();
      await expect(probleme(page)).toBeVisible();
      await expect(page.getByLabel('Résumé')).toHaveValue('Une longue saisie à ne pas perdre.');
      await expect(page.getByRole('main')).not.toContainText('Rien n’a été publié');
      await regarder(page, `recettes-b-coupure-${recu ? 'apres' : 'avant'}`);
      // La connexion revient : un nouvel essai aboutit, ou dit que la fiche a déjà changé.
      await page.unroute('**/*');
      await page.getByRole('button', { name: /Enregistrer/ }).click();
      await expect(page.getByText('Changements enregistrés.').or(page.getByText('La fiche a changé depuis'))).toBeVisible();
    });
  }

  test('éteindre avec la réponse perdue : rien de faux n’est affirmé', async ({ page, entrerComme }) => {
    await entrerComme('proprietaire');
    await page.goto('/fiches/VID-0001');
    await couper(page, true);
    await page.getByRole('button', { name: 'Éteindre' }).click();
    await expect(page.getByRole('heading', { name: /problème|connexion/i })).toBeVisible();
    await expect(page.getByRole('main')).not.toContainText('Rien n’a été publié');
    await regarder(page, 'recettes-b-coupure-eteindre');
  });

  test('envoi d’un fichier coupé : un message, et on peut recommencer', async ({ page, entrerComme }) => {
    await entrerComme('proprietaire');
    await page.goto('/donnees/importer');
    await page.getByLabel('Fichier à importer').setInputFiles({ name: 'x.csv', mimeType: 'text/csv', buffer: Buffer.from('numero;type;titre\r\nQ-1;video;Coupé\r\n') });
    await couper(page, false);
    await page.getByRole('button', { name: 'Voir l’aperçu' }).click();
    await expect(probleme(page)).toContainText('La réponse n’est pas arrivée');
    await page.unroute('**/*');
    await page.getByRole('button', { name: 'Recharger la page' }).click();
    await page.getByLabel('Fichier à importer').setInputFiles({ name: 'x.csv', mimeType: 'text/csv', buffer: Buffer.from('numero;type;titre\r\nQ-1;video;Coupé\r\n') });
    await page.getByRole('button', { name: 'Voir l’aperçu' }).click();
    await expect(page.getByRole('heading', { name: /^Aperçu/ })).toBeVisible();
  });
});
