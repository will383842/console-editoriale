/** Recettes A, scénario 4 : modifier une fiche allumée. L'ancienne version validée reste dehors. */
import type { Page } from '@playwright/test';
import { adresse, ajouter, allumer, expect, exporter, regarder, test } from './recettes-a-outils';

test.use({ fiches: 0 });

const dehors = async (page: Page) => (await exporter(page)).elements.map((e) => [e.titre, e.texte]);

async function modifier(page: Page, numero: string, rubrique: string, valeur: string) {
  await page.goto(`${adresse(numero)}/modifier`);
  await page.getByLabel(rubrique, { exact: true }).fill(valeur);
  await page.getByRole('button', { name: 'Enregistrer' }).click();
}

test('les nouveaux mots attendent ; la version validée reste dans l’export', async ({ page, entrerComme }) => {
  await entrerComme('proprietaire');
  const n = await ajouter(page, { titre: 'Modifiable', titrePublic: 'Titre de départ', texte: 'Premiers mots.' });
  await allumer(page, n);

  await modifier(page, n, 'Texte public', 'Deuxièmes mots, pas encore validés.');
  await expect(page.getByText('Changements enregistrés.')).toBeVisible();
  await expect(page.getByRole('heading', { name: 'Allumée', exact: true })).toBeVisible();
  await expect(page.getByRole('heading', { name: 'Texte en attente' })).toBeVisible();
  await regarder(page, 'recettes-a-en-attente');
  expect(await dehors(page)).toEqual([['Titre de départ', 'Premiers mots.']]);

  // Une rubrique publique demande confirmation ; sans elle, rien ne change dehors.
  await modifier(page, n, 'Titre public', 'Titre nouveau');
  await expect(page.getByText('remplaceront tout de suite')).toBeVisible();
  expect(await dehors(page)).toEqual([['Titre de départ', 'Premiers mots.']]);

  // Valider demande aussi confirmation. « Annuler » ne publie rien.
  await page.goto(adresse(n));
  await page.getByRole('button', { name: 'Valider les mots' }).click();
  await expect(page.getByRole('dialog')).toContainText('remplaceront tout de suite');
  await page.getByRole('dialog').getByRole('button', { name: 'Annuler' }).click();
  expect(await dehors(page)).toEqual([['Titre de départ', 'Premiers mots.']]);

  await page.goto(adresse(n));
  await page.getByRole('button', { name: 'Valider les mots' }).click();
  await page.getByRole('dialog').getByRole('button', { name: 'Oui, valider' }).click();
  await expect(page.getByText('Mots validés.')).toBeVisible();
  expect(await dehors(page)).toEqual([['Titre de départ', 'Deuxièmes mots, pas encore validés.']]);

  // Revenir à la version 1 crée une version en attente : l'export ne bouge pas avant validation.
  await page.goto(adresse(n));
  await page.getByText(/^Versions du texte/).click();
  await page.getByRole('button', { name: 'Reprendre la version 1' }).click();
  await expect(page.getByText('Ancien texte repris.')).toBeVisible();
  expect(await dehors(page)).toEqual([['Titre de départ', 'Deuxièmes mots, pas encore validés.']]);
});

test('l’assistant prépare de nouveaux mots sans rien changer dehors', async ({ page, entrerComme }) => {
  await entrerComme('proprietaire');
  const n = await ajouter(page, { titre: 'Partagée', titrePublic: 'Titre de départ', texte: 'Premiers mots.' });
  await allumer(page, n);

  await entrerComme('assistant');
  await modifier(page, n, 'Texte public', 'Proposition de l’assistant.');
  await expect(page.getByText('Changements enregistrés.')).toBeVisible();
  await expect(page.getByRole('button', { name: /Valider|Allumer|Éteindre/ })).toHaveCount(0);
  await modifier(page, n, 'Titre public', 'Titre forcé');
  // Le refus lui-même, pas l'avertissement du haut de la page, qui dit la même phrase avant l'envoi.
  await expect(page.getByRole('main').getByRole('alert')).toContainText('Seul le propriétaire peut changer ce qui est visible dehors.');

  await entrerComme('proprietaire');
  expect(await dehors(page)).toEqual([['Titre de départ', 'Premiers mots.']]);
  await page.goto(adresse(n));
  await page.getByRole('button', { name: 'Valider les mots' }).click();
  await page.getByRole('dialog').getByRole('button', { name: 'Oui, valider' }).click();
  await expect(page.getByText('Mots validés.')).toBeVisible();
  expect(await dehors(page)).toEqual([['Titre de départ', 'Proposition de l’assistant.']]);
});

test('sans aucune rubrique remplie, pas de cadre vide', async ({ page, entrerComme }) => {
  await entrerComme('proprietaire');
  const n = await ajouter(page, { titre: 'Juste un texte' });
  const cadre = page.getByRole('heading', { name: 'La fiche', exact: true });
  await expect(cadre).toHaveCount(0);
  await modifier(page, n, 'Titre public', 'Un titre');
  await expect(page.getByText('Changements enregistrés.')).toBeVisible();
  await expect(cadre).toBeVisible();
});
