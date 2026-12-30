/** Lot 5 : le parcours réel, à l'ordinateur et au téléphone, avec des données fictives. */
import type { Page } from '@playwright/test';
import { choisirType, expect, ouvrirPrecisions, regarder as controler, test } from './commun';

/** Après une action, le titre de l'onglet est vide un instant : on l'attend avant de regarder. */
async function regarder(page: Page, nom: string) {
  await expect(page).toHaveTitle(/Console/);
  await controler(page, nom);
}

test('ajouter, valider, allumer, éteindre', async ({ page, entrerComme }) => {
  await entrerComme('proprietaire');
  await page.goto('/bibliotheque');
  await regarder(page, 'fiches-bibliotheque');
  await page.getByRole('link', { name: 'Ajouter une fiche' }).click();
  await expect(page.getByRole('heading', { level: 1, name: 'Ajouter une fiche' })).toBeVisible();
  await regarder(page, 'fiches-ajouter');
  await page.getByLabel('Titre de travail').fill('Atelier fictif à filmer');
  // Sans type : l'écran revient au choix à faire, loin du bouton.
  await page.getByRole('button', { name: 'Ajouter la fiche' }).click();
  await expect(page.getByText('Ce champ est obligatoire.')).toBeInViewport();
  await expect(page.getByRole('radio').first()).toBeFocused();
  await choisirType(page, 'video');
  await ouvrirPrecisions(page);
  await page.getByLabel('Titre public').fill('Un atelier inventé');
  await page.getByLabel('Texte public').fill('Camille Exemple montre un atelier inventé.\nDeuxième ligne.');
  await page.getByText('Droits et personnes citées').click();
  await page.getByLabel('Ce contenu appartient à quelqu’un d’autre').check();
  await page.getByRole('button', { name: 'Ajouter la fiche' }).click();
  await expect(page.getByText('Obligatoire pour un contenu de tiers.').first()).toBeVisible();
  await expect(page.getByLabel('Titulaire des droits')).toBeFocused();
  await expect(page.getByLabel('Titre de travail')).toHaveValue('Atelier fictif à filmer');
  await regarder(page, 'fiches-ajouter-refus');
  await page.getByLabel('Titulaire des droits').fill('Studio Exemple');
  await page.getByLabel('Usage permis').fill('Site et réseaux');
  await page.getByRole('button', { name: 'Ajouter la fiche' }).click();

  await expect(page.getByRole('heading', { level: 1, name: 'Atelier fictif à filmer' })).toBeVisible();
  await expect(page.getByRole('heading', { name: 'Pas allumée' })).toBeVisible();
  await regarder(page, 'fiches-a-valider');
  await page.getByRole('button', { name: 'Valider les mots' }).click();
  await expect(page.getByText('Mots validés.')).toBeVisible();
  // La cadence bloque : une autre fiche fictive vient d'être allumée.
  await expect(page.getByText('Il faut 14 jours entre deux allumages.')).toBeVisible();
  await expect(page.getByRole('button', { name: 'Allumer', exact: true })).toHaveCount(0);
  await regarder(page, 'fiches-bloquee');
});

test.describe('sans allumage récent', () => {
  test.use({ fiches: 0 });

  test('l’aperçu précède l’allumage, et éteindre est immédiat', async ({ page, entrerComme }) => {
    await entrerComme('proprietaire');
    await page.goto('/bibliotheque');
    await expect(page.getByText('Aucune fiche pour l’instant')).toBeVisible();
    await regarder(page, 'fiches-vide');
    await page.getByRole('link', { name: 'Ajouter une fiche' }).click();
    await choisirType(page, 'preuve');
    await page.getByLabel('Titre de travail').fill('Preuve fictive');
    await page.getByLabel('Texte public').fill('Camille Exemple a tenu un atelier inventé.');
    await page.getByRole('button', { name: 'Ajouter la fiche' }).click();
    await page.getByRole('button', { name: 'Valider les mots' }).click();
    await expect(page.getByRole('heading', { name: 'Prête à allumer' })).toBeVisible();
    await regarder(page, 'fiches-prete');

    await page.getByRole('button', { name: 'Allumer', exact: true }).click();
    const boite = page.getByRole('dialog');
    await expect(boite).toContainText('Voici exactement ce qui sortira');
    await expect(boite).toContainText('Ce qu’éteindre ne retire pas');
    await page.screenshot({ path: `captures/${test.info().project.name}-fiches-allumer.png` });
    await boite.getByRole('button', { name: 'Oui, allumer' }).click();
    await expect(page.getByRole('heading', { name: 'Allumée', exact: true })).toBeVisible();
    await regarder(page, 'fiches-allumee');

    // Changer une rubrique publique demande confirmation.
    await page.getByRole('link', { name: 'Modifier la fiche' }).click();
    await page.getByLabel('Titre public').fill('Titre montré');
    await page.getByRole('button', { name: 'Enregistrer' }).click();
    await expect(page.getByText('remplaceront tout de suite')).toBeVisible();
    await regarder(page, 'fiches-confirmer');
    await page.getByRole('button', { name: 'Oui, remplacer dans l’export' }).click();
    await expect(page.getByText('Changements enregistrés.')).toBeVisible();

    await page.getByRole('button', { name: 'Éteindre' }).click();
    await expect(page.getByText('Fiche éteinte.')).toBeVisible();
    await regarder(page, 'fiches-eteinte');
  });
});

test('un conflit est signalé sans perdre la saisie', async ({ page, context, entrerComme }) => {
  await entrerComme('proprietaire');
  await page.goto('/fiches/VID-0001/modifier');
  await page.getByLabel('Résumé').fill('Mon résumé à moi');
  const autre = await context.newPage();
  await autre.goto('/fiches/VID-0001/modifier');
  await autre.getByLabel('Résumé').fill('Le résumé d’un autre');
  await autre.getByRole('button', { name: 'Enregistrer' }).click();
  await expect(autre.getByText('Changements enregistrés.')).toBeVisible();
  await page.getByRole('button', { name: 'Enregistrer' }).click();
  await expect(page.getByText('La fiche a changé depuis')).toBeVisible();
  await expect(page.getByLabel('Résumé')).toHaveValue('Mon résumé à moi');
  await regarder(page, 'fiches-conflit');
  await page.getByRole('button', { name: 'Enregistrer ma saisie' }).click();
  await expect(page.getByText('Changements enregistrés.')).toBeVisible();
  await expect(page.getByText('Mon résumé à moi')).toBeVisible();
});

test('lancer plusieurs fiches : les raisons, fiche par fiche', async ({ page, entrerComme }) => {
  await entrerComme('proprietaire');
  await page.goto('/bibliotheque?tri=numero');
  const cases = page.getByRole('checkbox', { name: /^Choisir/ });
  await cases.nth(0).check();
  await cases.nth(1).check();
  await page.getByRole('button', { name: 'Allumer plusieurs fiches ensemble' }).click();
  await expect(page.getByRole('heading', { level: 1, name: 'Allumer ensemble' })).toBeVisible();
  await regarder(page, 'fiches-lancer');
  await page.getByRole('link', { name: 'Ajouter d’autres fiches' }).click();
  await expect(page.getByText('2 déjà choisies.')).toBeVisible();
});

test('lancer deux fiches prêtes, ensemble', async ({ page, entrerComme }) => {
  await entrerComme('proprietaire');
  // Deux fiches fictives prêtes et sans dépendance.
  await page.goto('/bibliotheque?statut=pret&tri=numero');
  await page.getByRole('checkbox', { name: 'Choisir CONV-0001' }).check();
  await page.getByRole('checkbox', { name: 'Choisir POD-0002' }).check();
  await page.getByRole('button', { name: 'Allumer plusieurs fiches ensemble' }).click();
  await page.getByRole('button', { name: 'Allumer ces 2 fiches' }).click();
  await page.getByRole('dialog').getByRole('button', { name: 'Oui, tout allumer' }).click();
  await expect(page.getByText('2 fiches allumées ensemble.')).toBeVisible();
});

test('fiche complète, repliée, et filtres ouverts', async ({ page, entrerComme }) => {
  await entrerComme('proprietaire');
  await page.goto('/fiches/VID-0001');
  await page.getByText('Niveau, rappel, partage, archive').click();
  await page.getByText(/^Versions du texte/).click();
  await page.getByText('Historique').click();
  await regarder(page, 'fiches-detail');
  await page.goto('/bibliotheque?etiquette=atelier&tri=titre');
  await regarder(page, 'fiches-filtres');
});

test('l’assistant et le lecteur n’atteignent pas ce qu’ils ne doivent pas', async ({ page, entrerComme }) => {
  await entrerComme('assistant');
  await page.goto('/bibliotheque?tri=numero');
  await expect(page.getByRole('checkbox')).toHaveCount(0);
  expect((await page.goto('/bibliotheque/lancer'))!.status()).toBe(404);
  await page.goto('/fiches/VID-0001');
  await expect(page.getByRole('button', { name: /Éteindre|Allumer|Valider/ })).toHaveCount(0);
  await regarder(page, 'fiches-assistant');
  await entrerComme('lecteur');
  for (const chemin of ['/bibliotheque', '/fiches/VID-0001', '/fiches/VID-0001/modifier', '/bibliotheque/ajouter']) {
    expect((await page.goto(chemin))!.status(), chemin).toBe(404);
  }
});

test('éteindre montre quoi nettoyer ; « jamais » n’a aucun bouton Allumer', async ({ page, entrerComme }) => {
  await entrerComme('proprietaire');
  // La première fiche fictive est allumée et a déjà servi sur un support.
  await page.goto('/fiches/VID-0001');
  await page.getByRole('button', { name: 'Éteindre' }).click();
  await expect(page.getByRole('heading', { name: 'À nettoyer' })).toBeVisible();
  await expect(page.getByRole('link', { name: 'https://exemple.test/page' })).toBeVisible();
  await regarder(page, 'fiches-a-nettoyer');
  await page.goto('/fiches/CONF-0001');
  await expect(page.getByText('Cette fiche est au niveau « jamais ».')).toBeVisible();
  await expect(page.getByRole('button', { name: /Allumer|Confirmer/ })).toHaveCount(0);
});
