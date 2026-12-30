import { codeTotp, depuisBase32 } from '../src/serveur/totp';
import { MOT_DE_PASSE, expect, regarder, test } from './commun';

const NOUVEAU = 'une autre phrase inventée';

test('inviter, accepter une seule fois, changer le rôle, couper', async ({ page, browser, entrerComme }) => {
  await entrerComme('proprietaire');
  await page.goto('/reglages/comptes');
  await page.getByLabel('Son nom').fill('Sacha Exemple');
  await page.getByLabel('Son identifiant').fill('sacha');
  await page.getByRole('button', { name: 'Créer le lien' }).click();
  const lien = (await page.locator('[data-lien]').textContent())!;
  expect(lien).toContain('/invitation/');
  await regarder(page, 'reglages-comptes');

  const contexte = await browser.newContext({ viewport: page.viewportSize() });
  const invite = await contexte.newPage();
  await invite.goto(lien);
  await expect(invite.getByRole('heading', { name: 'Bienvenue, Sacha Exemple' })).toBeVisible();
  await regarder(invite, 'invitation');
  await invite.getByLabel('Choisissez un mot de passe').fill(NOUVEAU);
  await invite.getByLabel('Le même, encore').fill(NOUVEAU);
  await invite.getByRole('button', { name: 'Créer mon accès' }).click();
  await expect(invite).toHaveURL(/\/reglages$/);
  await expect(invite.getByRole('navigation', { name: 'Réglages' })).toHaveCount(0);
  await contexte.clearCookies();
  await invite.goto(lien);
  await expect(invite.getByRole('heading', { name: 'Ce lien ne sert plus' })).toBeVisible();
  await regarder(invite, 'invitation-finie');
  await contexte.close();

  await page.reload();
  await page.getByText('Modifier Sacha Exemple').click();
  const fiche = page.getByRole('listitem').filter({ hasText: 'Modifier Sacha Exemple' });
  await fiche.getByLabel('Rôle').selectOption('lecteur');
  await fiche.getByRole('button', { name: 'Changer le rôle' }).click();
  await page.getByRole('dialog').getByRole('button', { name: 'Changer' }).click();
  await expect(fiche.getByText('Lecteur', { exact: true }).first()).toBeVisible();
  await fiche.getByText('Modifier Sacha Exemple').click();
  await fiche.getByRole('button', { name: 'Couper le compte' }).click();
  await regarder(page, 'reglages-comptes-couper');
  await page.getByRole('dialog').getByRole('button', { name: 'Couper', exact: true }).click();
  await expect(fiche.getByText('Coupé', { exact: true })).toBeVisible();
});

test('double facteur, codes de secours et mot de passe', async ({ page, entrerComme }) => {
  await entrerComme('assistant');
  await page.goto('/reglages');
  await regarder(page, 'reglages-mon-compte');
  await page.getByRole('button', { name: 'Activer le double facteur' }).click();
  await expect(page.getByRole('img', { name: 'Code à scanner' })).toBeVisible();
  await regarder(page, 'reglages-double-facteur');
  const cle = (await page.locator('[data-cle]').textContent())!;
  await page.getByLabel('2. Tapez le code à 6 chiffres affiché').fill(codeTotp(depuisBase32(cle), Date.now() / 1000));
  await page.getByRole('button', { name: 'Activer', exact: true }).click();
  await expect(page.getByRole('list', { name: 'Codes de secours' }).getByRole('listitem')).toHaveCount(10);
  await regarder(page, 'reglages-codes-de-secours');
  await page.getByRole('button', { name: 'J’ai noté mes codes' }).click();
  await expect(page.getByText('Codes de secours restants : 10.')).toBeVisible();

  await page.getByLabel('Mot de passe actuel').fill(MOT_DE_PASSE);
  await page.getByLabel('Nouveau mot de passe').fill(NOUVEAU);
  await page.getByLabel('Le nouveau, encore').fill(NOUVEAU);
  await page.getByRole('button', { name: 'Changer le mot de passe' }).click();
  await expect(page.getByText('Mot de passe changé.')).toBeVisible();

  await page.getByText('Retirer le double facteur').click();
  await page.getByLabel('Votre mot de passe').fill(NOUVEAU);
  await page.getByRole('button', { name: 'Retirer', exact: true }).click();
  await expect(page.getByRole('button', { name: 'Activer le double facteur' })).toBeVisible();
});

test('sessions, types et étiquettes', async ({ page, entrerComme }) => {
  await entrerComme('proprietaire');
  await page.goto('/reglages/sessions');
  await expect(page.getByText('Vous, ici')).toBeVisible();
  await regarder(page, 'reglages-sessions');
  await page.getByRole('button', { name: 'Fermer toutes les autres' }).click();
  await expect(page.getByText('Les autres sessions sont fermées.')).toBeVisible();
  await expect(page.getByRole('button', { name: 'Fermer toutes les autres' })).toHaveCount(0);

  await page.goto('/reglages/types');
  await page.getByText('Modifier « Vidéo »').click();
  const video = page.getByRole('listitem').filter({ hasText: 'VID-0001' });
  await video.getByRole('button', { name: 'Masquer ce type' }).click();
  await expect(video.getByText('Masqué', { exact: true })).toBeVisible();
  await regarder(page, 'reglages-types');

  await page.goto('/reglages/etiquettes');
  await page.getByText('Modifier « essai »').click();
  const essai = page.getByRole('listitem').filter({ hasText: 'Modifier « essai »' });
  await essai.getByLabel('Réunir avec').selectOption({ label: 'atelier' });
  await regarder(page, 'reglages-etiquettes');
  await essai.getByRole('button', { name: 'Réunir' }).click();
  await page.getByRole('dialog').getByRole('button', { name: 'Réunir' }).click();
  await expect(page.getByRole('heading', { name: '2 étiquettes' })).toBeVisible();
  await page.getByText('Modifier « atelier »').click();
  const atelier = page.getByRole('listitem').filter({ hasText: 'Modifier « atelier »' });
  await atelier.getByLabel('Nouveau nom').fill('forge');
  await atelier.getByRole('button', { name: 'Renommer' }).click();
  await expect(page.getByText('Modifier « forge »')).toBeVisible();
});
