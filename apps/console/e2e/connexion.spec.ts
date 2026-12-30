import { MOT_DE_PASSE, expect, regarder, test } from './commun';

test.describe('base vierge', () => {
  test.use({ vierge: true });
  test('le premier démarrage crée le propriétaire avec le code du terminal', async ({ page, serveur }) => {
    await page.goto('/');
    await expect(page).toHaveURL(/premier-demarrage/);
    await regarder(page, 'premier-demarrage');
    const code = /ce code :\s*(\S+)/.exec(serveur.sortie())?.[1] ?? '';
    expect(code).not.toBe('');
    await page.getByLabel('Code du terminal').fill(code);
    await page.getByLabel('Votre nom').fill('Camille Exemple');
    await page.getByLabel('Identifiant').fill('camille');
    await page.getByLabel('Mot de passe').fill(MOT_DE_PASSE);
    await page.getByRole('button', { name: 'Créer le compte' }).click();
    await expect(page.getByRole('heading', { level: 1, name: 'Aujourd’hui' })).toBeVisible();
    await expect(page.getByText('Camille Exemple · Propriétaire')).toHaveCount(1);
  });
});

test('se connecter, se tromper, se déconnecter', async ({ page }) => {
  await page.goto('/bibliotheque');
  await expect(page).toHaveURL(/connexion/);
  await regarder(page, 'connexion');
  await page.getByLabel('Identifiant').fill('proprietaire');
  await page.getByLabel('Mot de passe').fill('ce n’est pas le bon');
  await page.getByRole('button', { name: 'Se connecter' }).click();
  // Next a aussi une zone « alert » vide : on cherche la nôtre par son texte.
  await expect(page.getByRole('alert').filter({ hasText: /incorrect/i })).toBeVisible();
  await expect(page.getByLabel('Identifiant')).toHaveValue('proprietaire');
  await expect(page.getByLabel('Mot de passe')).toHaveValue('');
  await page.getByLabel('Mot de passe').fill(MOT_DE_PASSE);
  await page.getByRole('button', { name: 'Se connecter' }).click();
  await expect(page).toHaveURL(/bibliotheque|\/$/);
  await page.getByRole('button', { name: 'Se déconnecter' }).click();
  await expect(page).toHaveURL(/connexion/);
});

test('chaque rôle ne voit que ses entrées de menu', async ({ page, entrerComme, isMobile }) => {
  const menu = page.getByRole('navigation', { name: 'Menu principal' }).getByRole('link');
  await entrerComme('proprietaire');
  await page.goto('/reglages');
  if (isMobile) {
    // Cinq cases au plus dans la barre du bas : la fin du menu est sous « Plus ».
    await expect(menu).toHaveText(['Aujourd’hui', 'Fiches', 'Préparer', 'Déjà sorti']);
    await page.getByText('Plus', { exact: true }).click();
  }
  await expect(menu).toHaveText(['Aujourd’hui', 'Fiches', 'Préparer', 'Déjà sorti', 'Données', 'Réglages']);
  await entrerComme('assistant');
  await page.goto('/reglages');
  await expect(menu).toHaveText(['Aujourd’hui', 'Fiches', 'Préparer', 'Déjà sorti', 'Réglages']);
  await entrerComme('lecteur');
  await page.goto('/reglages');
  await expect(menu).toHaveText(['Public', 'Réglages']);
});
