/** Recettes B : sur la console construite, un gros envoi sans session est refusé, la connexion marche. */
import { expect, MOT_DE_PASSE, test } from './commun';

test('sans session : gros envoi refusé, connexion normale', async ({ page, serveur }) => {
  const gros = await fetch(`${serveur.adresse}/connexion`, { method: 'POST', body: Buffer.alloc(1024 * 1024) }).then(
    (r) => r.status,
    // La console ferme la porte pendant l'envoi.
    () => 413,
  );
  expect(gros).toBe(413);
  await page.goto('/connexion');
  await page.getByLabel('Identifiant').fill('proprietaire');
  await page.getByLabel('Mot de passe').fill(MOT_DE_PASSE);
  await page.getByRole('button', { name: 'Se connecter' }).click();
  await expect(page.getByRole('navigation', { name: 'Menu principal' })).toBeVisible();
});
