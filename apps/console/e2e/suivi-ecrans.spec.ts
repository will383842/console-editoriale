/** Aujourd'hui, Où c'est sorti, Préparer une sortie : le parcours réel, à l'ordinateur et au téléphone. */
import { execFile } from 'node:child_process';
import { promisify } from 'node:util';
import { APPLICATION } from './chemins';
import { expect, regarder, test } from './commun';

const preparer = async (serveur: { dossier: string; jetons: { proprietaire: string } | null }) => {
  await promisify(execFile)(process.execPath, ['--import', 'tsx', 'e2e/suivi-preparer.ts', serveur.dossier, serveur.jetons!.proprietaire], {
    cwd: APPLICATION,
  });
};

test.describe('avec des fiches', () => {
  test.beforeEach(async ({ serveur }) => preparer(serveur));

  test('Aujourd’hui montre ce qui bloque et mène à la fiche', async ({ page, entrerComme }) => {
    await entrerComme('proprietaire');
    await page.goto('/');
    await expect(page.getByRole('heading', { name: 'Allumées, mais retenues' })).toBeVisible();
    await expect(page.getByRole('heading', { name: 'Éteintes mais encore en ligne' })).toBeVisible();
    await expect(page.getByText('Les droits ont expiré.')).toBeVisible();
    await expect(page.getByText(/Dernière sauvegarde/)).toBeVisible();
    await regarder(page, 'suivi-aujourdhui');
    await page.getByRole('link', { name: /Annonce imaginaire à relire/ }).first().click();
    await expect(page).toHaveURL(/\/fiches\//);
    await entrerComme('assistant');
    await page.goto('/');
    await expect(page.getByRole('heading', { name: 'Attendent le oui du propriétaire' })).toBeVisible();
    await regarder(page, 'suivi-aujourdhui-assistant');
  });

  test('Où c’est sorti : ajouter un lien, puis marquer comme retiré', async ({ page, entrerComme }) => {
    await entrerComme('proprietaire');
    await page.goto('/usages');
    await expect(page.getByText(/à retirer : encore en ligne/)).toBeVisible();
    await regarder(page, 'suivi-usages');

    await page.getByText('Ajouter un lien', { exact: true }).click();
    await page.getByRole('combobox', { name: 'Fiche' }).fill('BLOG-9999');
    await page.getByRole('combobox', { name: 'Support' }).fill('Forum exemple');
    await page.getByLabel('Lien (facultatif)').fill('https://exemple.test/reprise');
    await page.getByRole('button', { name: 'Enregistrer' }).click();
    await expect(page.getByText('La fiche BLOG-9999 est introuvable.')).toBeVisible();
    await expect(page.getByRole('combobox', { name: 'Support' })).toHaveValue('Forum exemple');
    await regarder(page, 'suivi-usages-erreur');

    await page.getByRole('combobox', { name: 'Fiche' }).fill('VID-0001');
    await page.getByLabel(/Tiers, non maîtrisé/).check();
    await page.getByRole('button', { name: 'Enregistrer' }).click();
    await expect(page.getByText('La sortie est notée.')).toBeVisible();
    await expect(page.getByText('Tiers, non maîtrisé', { exact: true })).toBeVisible();

    await page.goto('/usages?vue=fiche');
    const ligne = page.getByRole('listitem').filter({ hasText: 'Journal exemple' }).filter({ has: page.getByRole('button') });
    await ligne.getByRole('button', { name: 'Marquer comme retiré' }).click();
    await regarder(page, 'suivi-usages-retirer');
    await page.getByRole('button', { name: 'Oui, il est retiré' }).click();
    await expect(page.getByText('La sortie est marquée comme retirée.')).toBeVisible();
    await expect(page).toHaveTitle(/Où c’est sorti/);
    await expect(page.getByText(/^Retiré le/)).toBeVisible();
    await regarder(page, 'suivi-usages-par-fiche');
  });

  test('Préparer une sortie : copier, puis « C’est publié »', async ({ page, context, entrerComme }) => {
    await context.grantPermissions(['clipboard-read', 'clipboard-write']);
    await entrerComme('assistant');
    await page.goto('/sorties');
    await regarder(page, 'suivi-sorties-support');
    await page.getByRole('navigation', { name: 'Support' }).getByRole('link', { name: 'Lettre exemple' }).click();
    await expect(page.getByRole('link', { name: /Une méthode inventée/ })).toBeVisible();
    // La fiche retenue et la fiche éteinte ne sont pas proposées.
    await expect(page.getByRole('link', { name: /Portrait inventé|Entretien fictif/ })).toHaveCount(0);
    await regarder(page, 'suivi-sorties-liste');
    await page.getByRole('link', { name: /Une méthode inventée/ }).click();
    const attendu = 'Camille Exemple raconte : une méthode inventée pour animer un atelier.\n\nhttps://exemple.test/methode';
    await expect(page.getByLabel('Ce qui sera copié')).toHaveValue(attendu);
    await page.getByRole('button', { name: 'Copier' }).click();
    await expect(page.getByText('Copié. Collez le texte')).toBeVisible();
    // Le presse-papiers de Windows rend « \r\n ».
    expect((await page.evaluate(() => navigator.clipboard.readText())).replaceAll('\r\n', '\n')).toBe(attendu);
    await regarder(page, 'suivi-sorties-apercu');
    await page.getByLabel('Lien de la publication').fill('https://exemple.test/lettre-12');
    await page.getByRole('button', { name: 'C’est publié' }).click();
    await expect(page.getByText('C’est noté. La console n’a rien publié.')).toBeVisible();
    // Après une action, Next pose le titre de l'onglet un peu plus tard.
    await expect(page).toHaveTitle(/Préparer une sortie/);
    await expect(page.getByRole('link', { name: /Une méthode inventée.*Déjà sortie/ })).toBeVisible();
    await regarder(page, 'suivi-sorties-note');
    await page.goto('/usages');
    await expect(page.getByRole('link', { name: 'https://exemple.test/lettre-12' })).toBeVisible();
  });

  test('presse-papiers refusé : le texte est sélectionné à la place', async ({ page, entrerComme }) => {
    await page.addInitScript(() => {
      Object.defineProperty(navigator, 'clipboard', { value: { writeText: () => Promise.reject(new Error('refusé')) } });
      document.execCommand = () => false;
    });
    await entrerComme('proprietaire');
    await page.goto('/sorties?support=Lettre+exemple');
    await page.getByRole('link', { name: /Une méthode inventée/ }).click();
    await page.getByRole('button', { name: 'Copier' }).click();
    await expect(page.getByText('La copie automatique est refusée.')).toBeVisible();
    const selection = await page.getByLabel('Ce qui sera copié').evaluate((z: HTMLTextAreaElement) => z.selectionEnd - z.selectionStart);
    expect(selection).toBeGreaterThan(50);
    await regarder(page, 'suivi-sorties-copie-refusee');
  });

  test('le lecteur ne voit que l’aperçu public', async ({ page, entrerComme }) => {
    await entrerComme('lecteur');
    await page.goto('/sorties?support=Lettre+exemple&fiche=BLOG-0001');
    await expect(page.getByRole('heading', { level: 1, name: 'Ce qui est public' })).toBeVisible();
    await expect(page.getByRole('heading', { name: 'Animer un atelier' })).toBeVisible();
    await expect(page.getByRole('button', { name: /Copier|publié/ })).toHaveCount(0);
    await expect(page.getByText(/Portrait inventé|Entretien fictif|une méthode inventée pour animer un atelier$/)).toHaveCount(0);
    await regarder(page, 'suivi-sorties-lecteur');
    await page.goto('/');
    await expect(page).toHaveURL(/sorties/);
    expect((await page.goto('/usages'))!.status()).toBe(404);
  });
});

test.describe('sans aucune fiche', () => {
  test.use({ fiches: 0 });
  test('les écrans vides disent quoi faire', async ({ page, entrerComme }) => {
    await entrerComme('proprietaire');
    for (const [chemin, nom] of [['/', 'aujourdhui'], ['/usages', 'usages'], ['/sorties', 'sorties']] as const) {
      await page.goto(chemin);
      await expect(page.getByRole('heading', { level: 1 })).toBeVisible();
      await regarder(page, `suivi-vide-${nom}`);
      if (nom === 'sorties') await expect(page.getByRole('heading', { name: 'Rien ne peut sortir pour le moment' })).toBeVisible();
    }
  });
});
