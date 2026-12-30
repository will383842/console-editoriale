/** Lot 12 : sans JavaScript, un champ de fichier ordinaire suffit. */
import sharp from 'sharp';
import { expect, test } from './commun';

test.use({ javaScriptEnabled: false, fiches: 0 });

// La validation se fait au clavier : la barre collante du bas, au téléphone, gêne le clic automatique.
test('ajouter puis modifier une photo sans JavaScript', async ({ page, entrerComme }) => {
  await entrerComme('proprietaire');
  const image = {
    name: 'aplat.png', mimeType: 'image/png',
    buffer: await sharp({ create: { width: 300, height: 200, channels: 3, background: '#2a3bd0' } }).png().toBuffer(),
  };
  await page.goto('/bibliotheque/ajouter');
  await page.locator('input[name="type"][value="photo"]').check();
  await page.getByLabel('Texte public').fill('Des mots à garder.');
  await page.getByLabel('Choisir un fichier').setInputFiles(image);
  // Sans titre : refusé, et le texte est toujours là.
  await page.getByRole('button', { name: 'Ajouter la fiche' }).press('Enter');
  await expect(page.getByText('Ce champ est obligatoire.')).toBeVisible();
  await expect(page.getByLabel('Texte public')).toHaveValue('Des mots à garder.');
  await expect(page.locator('input[name="type"][value="photo"]')).toBeChecked();

  await page.getByLabel('Titre de travail').fill('Paysage inventé');
  await page.getByLabel('Choisir un fichier').setInputFiles(image);
  await page.getByRole('button', { name: 'Ajouter la fiche' }).press('Enter');
  await expect(page).toHaveURL(/fiches\/PHO-0001/);
  await expect(page.getByRole('img', { name: 'Paysage inventé' })).toBeVisible();

  await page.goto('/fiches/PHO-0001/modifier');
  await page.getByLabel('Retirer l’image').check();
  await page.getByRole('button', { name: 'Enregistrer' }).press('Enter');
  await expect(page).toHaveURL(/fait=modifiee/);
  await expect(page.getByRole('img', { name: 'Paysage inventé' })).toHaveCount(0);
});
