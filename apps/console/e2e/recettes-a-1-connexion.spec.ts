/** Recettes A, scénario 1 : premier démarrage, connexion, limites, double facteur, sessions. */
import type { Page } from '@playwright/test';
import { codeTotp, depuisBase32 } from '../src/serveur/totp';
import { MOT_DE_PASSE, appeler, expect, lireBase, photo, regarder, seConnecter, test } from './recettes-a-outils';

const MINUTE = 60_000;
const alerte = (page: Page, texte: RegExp) => page.getByRole('alert').filter({ hasText: texte });
const accueil = (page: Page) => expect(page.getByRole('heading', { level: 1, name: 'Aujourd’hui' })).toBeVisible();
const deconnecter = async (page: Page) => {
  await page.getByRole('button', { name: 'Se déconnecter' }).click();
  await expect(page).toHaveURL(/connexion/);
};

test.describe('base vierge', () => {
  test.use({ vierge: true });

  test('le premier démarrage refuse un faux code et de mauvaises saisies, puis ne sert plus', async ({ page, serveur }) => {
    await page.goto('/bibliotheque');
    await expect(page).toHaveURL(/premier-demarrage/);
    const code = /ce code :\s*(\S+)/.exec(serveur.sortie())![1]!;
    const remplir = async (c: string, motDePasse: string) => {
      await page.getByLabel('Code du terminal').fill(c);
      await page.getByLabel('Votre nom').fill('Camille Exemple');
      await page.getByLabel('Identifiant').fill('camille');
      await page.getByLabel('Mot de passe').fill(motDePasse);
      await page.getByRole('button', { name: 'Créer le compte' }).click();
    };
    await remplir('XXXX-XXXX-XXXX', MOT_DE_PASSE);
    await expect(alerte(page, /Ce code n’est pas le bon/)).toBeVisible();
    await expect(page.getByLabel('Identifiant')).toHaveValue('camille');
    await regarder(page, 'recettes-a-demarrage-refus');
    // Trop court : le navigateur retient l'envoi, et le serveur refuse l'appel direct.
    await remplir(code, 'court');
    await expect(page).toHaveURL(/premier-demarrage/);
    const direct = await appeler(serveur, null, 'premierDemarrage', {
      avant: { code, identifiant: 'camille', nom: 'Camille Exemple', motDePasse: 'court' },
    });
    expect(direct.texte).toContain('12');
    expect(lireBase(serveur.dossier, (db) => db.prepare('SELECT count(*) FROM comptes').pluck().get())).toBe(0);

    // Le code saisi en minuscules et avec des espaces reste accepté.
    await remplir(` ${code.toLowerCase()} `, MOT_DE_PASSE);
    await accueil(page);
    await deconnecter(page);
    await page.goto('/premier-demarrage');
    await expect(page).toHaveURL(/connexion/);
    const avant = photo(serveur.dossier);
    const second = await appeler(serveur, null, 'premierDemarrage', {
      avant: { code, identifiant: 'intrus', nom: 'Intrus', motDePasse: MOT_DE_PASSE },
    });
    expect(second.texte).toContain('Ce code n’est pas le bon');
    expect(photo(serveur.dossier)).toBe(avant);
    await seConnecter(page, 'camille');
    await accueil(page);
  });

  test('le code du terminal ne se devine pas : cinq essais, puis un quart d’heure', async ({ page, serveur, horloge }) => {
    const code = /ce code :\s*(\S+)/.exec(serveur.sortie())![1]!;
    const essai = (c: string) =>
      appeler(serveur, null, 'premierDemarrage', { avant: { code: c, identifiant: 'camille', nom: 'Camille Exemple', motDePasse: MOT_DE_PASSE } });
    for (let i = 0; i < 5; i++) expect((await essai('faux')).texte).toContain('Ce code n’est pas le bon');
    expect((await essai(code)).texte).toContain('Trop d’essais');
    horloge.avancer(16 * MINUTE);
    await essai(code);
    await seConnecter(page, 'camille');
    await accueil(page);
  });
});

test.describe('comptes prêts', () => {
  test.use({ fiches: 0 });

  test('erreurs et limite d’essais : même réponse pour un compte inconnu', async ({ page, horloge }) => {
    for (const identifiant of ['proprietaire', 'personne']) {
      for (let i = 0; i < 5; i++) {
        await seConnecter(page, identifiant, 'ce n’est pas le bon');
        await expect(alerte(page, /Identifiant, mot de passe ou code incorrect/)).toBeVisible();
      }
      // Même le bon mot de passe est refusé.
      await seConnecter(page, identifiant);
      await expect(alerte(page, /Trop d’essais. Attendez 15 minutes/)).toBeVisible();
    }
    await regarder(page, 'recettes-a-trop-d-essais');
    horloge.avancer(14 * MINUTE);
    await seConnecter(page);
    await expect(alerte(page, /Trop d’essais/)).toBeVisible();
    horloge.avancer(16 * MINUTE);
    await seConnecter(page);
    await accueil(page);
  });

  test('double facteur, codes de secours à usage unique, déconnexion', async ({ page, serveur, horloge }) => {
    await seConnecter(page);
    await accueil(page);
    await page.goto('/reglages');
    await page.getByRole('button', { name: 'Activer le double facteur' }).click();
    await page.getByText('Impossible de scanner ?').click();
    const secret = depuisBase32((await page.locator('[data-cle]').textContent())!);
    await page.getByLabel('2. Tapez le code à 6 chiffres affiché').fill(codeTotp(secret, Date.now() / 1000));
    await page.getByRole('button', { name: 'Activer', exact: true }).click();
    const codes = page.getByRole('list', { name: 'Codes de secours' }).getByRole('listitem');
    await expect(codes).toHaveCount(10);
    const secours = await codes.allTextContents();
    await deconnecter(page);

    await seConnecter(page);
    await expect(alerte(page, /incorrect/)).toBeVisible();
    await seConnecter(page, 'proprietaire', MOT_DE_PASSE, '000000');
    await expect(alerte(page, /incorrect/)).toBeVisible();
    await regarder(page, 'recettes-a-code-refuse');

    // Deux minutes plus tard : un code neuf passe une fois, et une seule.
    horloge.avancer(2 * MINUTE);
    const code = codeTotp(secret, (Date.now() + 2 * MINUTE) / 1000);
    await seConnecter(page, 'proprietaire', MOT_DE_PASSE, code);
    await accueil(page);
    await deconnecter(page);
    await seConnecter(page, 'proprietaire', MOT_DE_PASSE, code);
    await expect(alerte(page, /incorrect/)).toBeVisible();

    await seConnecter(page, 'proprietaire', MOT_DE_PASSE, secours[0]!);
    await accueil(page);
    await deconnecter(page);
    await seConnecter(page, 'proprietaire', MOT_DE_PASSE, secours[0]!);
    await expect(alerte(page, /incorrect/)).toBeVisible();
    // Un code de secours seul ne remplace pas le mot de passe.
    await seConnecter(page, 'proprietaire', 'ce n’est pas le bon', secours[1]!);
    await expect(alerte(page, /incorrect/)).toBeVisible();
    await seConnecter(page, 'proprietaire', MOT_DE_PASSE, secours[1]!);
    await accueil(page);
    expect(serveur.sortie()).not.toContain(MOT_DE_PASSE);
  });

  test('déconnexion : le retour arrière et l’ancien jeton ne rendent rien', async ({ page, context, serveur }) => {
    await seConnecter(page);
    await accueil(page);
    await page.goto('/bibliotheque');
    const jeton = (await context.cookies()).find((c) => c.name === 'session')!.value;
    await deconnecter(page);
    expect((await context.cookies()).filter((c) => c.name === 'session')).toEqual([]);
    await page.goBack();
    await page.reload();
    await expect(page).toHaveURL(/connexion/);
    const ancien = await fetch(`${serveur.adresse}/bibliotheque`, { headers: { Cookie: `session=${jeton}` }, redirect: 'manual' });
    expect(ancien.status).toBe(307);
  });

  test('session expirée : après 2 h sans rien faire, ou 12 h en tout', async ({ page, horloge }) => {
    await seConnecter(page);
    await accueil(page);
    horloge.avancer(119 * MINUTE);
    await page.goto('/bibliotheque');
    await expect(page).toHaveURL(/bibliotheque/);
    horloge.avancer((119 + 121) * MINUTE);
    await page.goto('/bibliotheque');
    await expect(page).toHaveURL(/connexion/);

    // Toutes les heures et demie : active, mais pas plus de 12 heures.
    horloge.avancer(0);
    await seConnecter(page);
    await accueil(page);
    for (let m = 90; m <= 630; m += 90) {
      horloge.avancer(m * MINUTE);
      await page.goto('/bibliotheque');
      await expect(page).toHaveURL(/bibliotheque/);
    }
    horloge.avancer(721 * MINUTE);
    await page.goto('/bibliotheque');
    await expect(page).toHaveURL(/connexion/);
  });

  test('envoyer un formulaire après l’expiration : rien n’est écrit, et on le dit', async ({ page, horloge, serveur }) => {
    await seConnecter(page);
    await accueil(page);
    await page.goto('/bibliotheque/ajouter');
    await page.getByLabel('Type').selectOption('preuve');
    await page.getByLabel('Titre de travail').fill('Saisie à ne pas perdre');
    horloge.avancer(3 * 60 * MINUTE);
    const fiches = () => lireBase(serveur.dossier, (db) => db.prepare('SELECT count(*) FROM fiches').pluck().get());
    await page.getByRole('button', { name: 'Ajouter la fiche' }).click();
    await expect(page.getByText('Votre session est terminée. Connectez-vous à nouveau.')).toBeVisible();
    await expect(page.getByLabel('Titre de travail')).toHaveValue('Saisie à ne pas perdre');
    expect(fiches()).toBe(0);
    await regarder(page, 'recettes-a-session-finie');
  });
});

test('la variable d’horloge ne fait rien sans le fichier des essais', async () => {
  // L'application ne la lit nulle part : seul recettes-a-horloge.mjs la connaît.
  const { globSync, readFileSync, statSync } = await import('node:fs');
  const path = await import('node:path');
  const { APPLICATION } = await import('./chemins');
  const fichiers = globSync(['src/**/*', 'scripts/**/*', '../../packages/*/src/**/*', '../../docker/**/*'], { cwd: APPLICATION })
    .map((f) => path.join(APPLICATION, f))
    .filter((f) => statSync(f).isFile());
  expect(fichiers.length).toBeGreaterThan(50);
  expect(fichiers.filter((f) => readFileSync(f, 'utf8').includes('HORLOGE_ESSAI'))).toEqual([]);
});
