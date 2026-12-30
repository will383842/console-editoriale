/**
 * Recettes A, scénario 3 : chaque blocage, un par un puis plusieurs à la fois.
 * Pour chacun : la raison est écrite, aucun bouton « Allumer », et l'appel direct est refusé sans rien écrire.
 */
import type { Page } from '@playwright/test';
import {
  adresse, ajouter, allumer, appeler, archiver, eteindre, expect, ficheEnBase, jour, niveau, numeros, photo,
  choisirType, ouvrirPrecisions, preparer, regarder, seConnecter, test, type Jetons,
} from './recettes-a-outils';

test.use({ fiches: 0 });
test.describe.configure({ timeout: 90_000 });

type Serveur = { adresse: string; dossier: string; jetons: Jetons | null };

const boutonsAllumer = (page: Page) => page.getByRole('button', { name: /^(Allumer|Confirmer une première fois)/ });

/** Appel direct, à la révision en cours : refusé avec ce message, et rien n'a bougé. */
async function refuse(serveur: Serveur, numero: string, message: string, action = 'allumerFiche') {
  const avant = photo(serveur.dossier);
  const r = await appeler(serveur, serveur.jetons!.proprietaire, action, {
    avant: { numero, revision: String(ficheEnBase(serveur.dossier, numero).revision) },
  });
  expect(r.texte).toContain(message);
  expect(photo(serveur.dossier)).toBe(avant);
}

/** La fiche dit la raison, sans bouton pour allumer, et le serveur refuse aussi. */
async function bloquee(page: Page, serveur: Serveur, numero: string, ...messages: string[]) {
  await page.goto(adresse(numero));
  await expect(page.getByRole('heading', { name: 'Pas allumée' })).toBeVisible();
  for (const m of messages) await expect(page.getByRole('main').getByText(m)).toBeVisible();
  await expect(page.getByRole('button', { name: 'Allumer', exact: true })).toHaveCount(0);
  for (const m of messages) await refuse(serveur, numero, m);
}

test('mots non validés', async ({ page, serveur, entrerComme }) => {
  await entrerComme('proprietaire');
  const n = await ajouter(page, { titre: 'Sans validation', valider: false });
  await bloquee(page, serveur, n, 'Aucune version du texte n’est validée.');
});

test('niveau « jamais » : aucun bouton, pas même la confirmation', async ({ page, serveur, entrerComme }) => {
  await entrerComme('proprietaire');
  const n = await ajouter(page, { titre: 'Jamais' });
  await niveau(page, n, 'plus tard', 'jamais');
  await bloquee(page, serveur, n, 'Cette fiche est au niveau « jamais ».');
  await expect(boutonsAllumer(page)).toHaveCount(0);
  await refuse(serveur, n, 'jamais', 'confirmerUnePremiereFois');
});

test('dépendance éteinte, puis absente', async ({ page, serveur, entrerComme }) => {
  await entrerComme('proprietaire');
  const socle = await ajouter(page, { titre: 'Socle' });
  const dessus = await ajouter(page, { titre: 'Dessus', dependances: socle });
  await bloquee(page, serveur, dessus, 'Une fiche dont elle dépend est éteinte ou absente.');
  await expect(page.getByRole('main').getByRole('link', { name: socle })).toBeVisible();
  const orpheline = await ajouter(page, { titre: 'Orpheline', dependances: 'PRV-9999' });
  await bloquee(page, serveur, orpheline, 'Une fiche dont elle dépend est éteinte ou absente.');
});

test('réponse requise non validée', async ({ page, serveur, entrerComme }) => {
  await entrerComme('proprietaire');
  const reponse = await ajouter(page, { titre: 'Réponse', valider: false });
  const n = await ajouter(page, { titre: 'Question', reponses: reponse });
  await bloquee(page, serveur, n, 'Une réponse requise n’est pas validée.');
});

test('droits manquants : le formulaire les exige, et un contenu importé sans droits reste bloqué', async ({ page, serveur, entrerComme }) => {
  await entrerComme('proprietaire');
  await page.goto('/bibliotheque/ajouter');
  await choisirType(page, 'preuve');
  await page.getByLabel('Titre de travail').fill('Tiers');
  await ouvrirPrecisions(page);
  await page.getByText('Droits et personnes citées').click();
  await page.getByLabel('Ce contenu appartient à quelqu’un d’autre').check();
  await page.getByRole('button', { name: 'Ajouter la fiche' }).click();
  await expect(page.getByText('Obligatoire pour un contenu de tiers.').first()).toBeVisible();

  const n = (await preparer(serveur.dossier, 'droits-manquants')) as string;
  await bloquee(page, serveur, n, 'Contenu de tiers : indiquez le titulaire et l’usage permis.');
});

test('droits expirés : le dernier jour compte, le lendemain la fiche sort de l’export', async ({ page, serveur, entrerComme, horloge }) => {
  await entrerComme('proprietaire');
  const hier = await ajouter(page, { titre: 'Droits finis', finDesDroits: jour(-1) });
  await bloquee(page, serveur, hier, 'Les droits ont expiré.');
  const ceSoir = await ajouter(page, { titre: 'Droits jusqu’à ce soir', finDesDroits: jour(0) });
  await allumer(page, ceSoir);
  expect(await numeros(page)).toEqual([ceSoir]);

  horloge.jours(1);
  await seConnecter(page);
  await expect(page.getByRole('heading', { level: 1, name: 'Aujourd’hui' })).toBeVisible();
  expect(await numeros(page)).toEqual([]);
  await page.goto(adresse(ceSoir));
  await expect(page.getByRole('heading', { name: 'Allumée, mais retenue' })).toBeVisible();
  await expect(page.getByText('Les droits ont expiré.')).toBeVisible();
  await regarder(page, 'recettes-a-retenue');
});

test('accord écrit manquant', async ({ page, serveur, entrerComme }) => {
  await entrerComme('proprietaire');
  const n = await ajouter(page, { titre: 'Personne citée', personneSansAccord: 'Dominique Essai' });
  await bloquee(page, serveur, n, 'Une personne citée n’a pas donné son accord écrit.');
});

test('« plus tard » : deux confirmations, la seconde un autre jour, au plus 7 jours après', async ({ page, serveur, entrerComme, horloge }) => {
  await entrerComme('proprietaire');
  const n = await ajouter(page, { titre: 'Plus tard' });
  await niveau(page, n, 'plus tard');
  await page.goto(adresse(n));
  await expect(page.getByText('faites d’abord une première confirmation.')).toBeVisible();
  await expect(page.getByRole('button', { name: 'Allumer', exact: true })).toHaveCount(0);
  await refuse(serveur, n, 'faites d’abord une première confirmation');

  const confirmer = async () => {
    await page.getByRole('button', { name: 'Confirmer une première fois' }).click();
    await expect(page.getByText('Première confirmation faite.')).toBeVisible();
  };
  await confirmer();
  await expect(page.getByText('Confirmez une seconde fois un autre jour.')).toBeVisible();
  await expect(boutonsAllumer(page)).toHaveCount(0);
  await refuse(serveur, n, 'Confirmez une seconde fois un autre jour');
  await regarder(page, 'recettes-a-attendre-demain');

  // Huit jours plus tard, la première confirmation ne compte plus.
  horloge.jours(8);
  await seConnecter(page);
  await expect(page.getByRole('heading', { level: 1, name: 'Aujourd’hui' })).toBeVisible();
  await page.goto(adresse(n));
  await expect(page.getByText('faites d’abord une première confirmation.')).toBeVisible();
  await confirmer();

  // Sept jours après la nouvelle : encore bon.
  horloge.jours(15);
  await seConnecter(page);
  await expect(page.getByRole('heading', { level: 1, name: 'Aujourd’hui' })).toBeVisible();
  await page.goto(adresse(n));
  await page.getByRole('button', { name: 'Allumer', exact: true }).click();
  await expect(page.getByRole('dialog')).toContainText('Seconde confirmation');
  await page.getByRole('dialog').getByRole('button', { name: 'Oui, allumer' }).click();
  await expect(page.getByText('Fiche allumée.')).toBeVisible();
});

test('14 jours entre deux allumages : refusé le treizième jour, permis le quatorzième', async ({ page, serveur, entrerComme, horloge }) => {
  await entrerComme('proprietaire');
  const premiere = await ajouter(page, { titre: 'Première' });
  const seconde = await ajouter(page, { titre: 'Seconde' });
  await allumer(page, premiere);
  await bloquee(page, serveur, seconde, 'Il faut 14 jours entre deux allumages.');
  // Éteindre la première ne rend pas le droit d'allumer plus tôt.
  await eteindre(page, premiere);
  await bloquee(page, serveur, seconde, 'Il faut 14 jours entre deux allumages.');

  horloge.jours(13);
  await seConnecter(page);
  await expect(page.getByRole('heading', { level: 1, name: 'Aujourd’hui' })).toBeVisible();
  // Les sessions de départ sont finies : l'appel direct prend celle qui vient d'être ouverte.
  const jeton = (await page.context().cookies()).find((c) => c.name === 'session')!.value;
  await bloquee(page, { ...serveur, jetons: { ...serveur.jetons!, proprietaire: jeton } }, seconde, 'Il faut 14 jours entre deux allumages.');

  horloge.jours(14);
  await seConnecter(page);
  await expect(page.getByRole('heading', { level: 1, name: 'Aujourd’hui' })).toBeVisible();
  await allumer(page, seconde);
});

test('fiche archivée, déjà allumée, niveau sauté : refusés à l’appel direct', async ({ page, serveur, entrerComme }) => {
  await entrerComme('proprietaire');
  const archivee = await ajouter(page, { titre: 'À archiver' });
  await archiver(page, archivee);
  await expect(page.getByRole('heading', { name: 'Archivée' })).toBeVisible();
  await expect(boutonsAllumer(page)).toHaveCount(0);
  await refuse(serveur, archivee, 'archivée');

  const allumee = await ajouter(page, { titre: 'Déjà là' });
  await allumer(page, allumee);
  await expect(boutonsAllumer(page)).toHaveCount(0);
  await refuse(serveur, allumee, 'Cette fiche est déjà allumée.');

  const avant = photo(serveur.dossier);
  const saut = await appeler(serveur, serveur.jetons!.proprietaire, 'changerLeNiveau', {
    avant: { numero: archivee, revision: String(ficheEnBase(serveur.dossier, archivee).revision), niveau: 'jamais' },
  });
  expect(saut.texte).toMatch(/cran|archivée/);
  for (const niveauInterdit of ['plus_tard', 'jamais']) {
    const r = await appeler(serveur, serveur.jetons!.proprietaire, 'changerLeNiveau', {
      avant: { numero: allumee, revision: String(ficheEnBase(serveur.dossier, allumee).revision), niveau: niveauInterdit },
    });
    expect(r.texte).toMatch(/cran|Éteignez la fiche/);
  }
  const archiverAllumee = await appeler(serveur, serveur.jetons!.proprietaire, 'archiverFiche', {
    avant: { numero: allumee, revision: String(ficheEnBase(serveur.dossier, allumee).revision) },
  });
  expect(archiverAllumee.texte).toContain('Éteignez la fiche avant de l’archiver.');
  expect(photo(serveur.dossier)).toBe(avant);
});

test('plusieurs blocages à la fois : toutes les raisons sont dites', async ({ page, serveur, entrerComme }) => {
  await entrerComme('proprietaire');
  const socle = await ajouter(page, { titre: 'Socle' });
  const reponse = await ajouter(page, { titre: 'Réponse', valider: false });
  await allumer(page, await ajouter(page, { titre: 'Allumage récent' }));
  const n = await ajouter(page, {
    titre: 'Tout bloque', valider: false, dependances: socle, reponses: reponse,
    finDesDroits: jour(-1), personneSansAccord: 'Dominique Essai',
  });
  await niveau(page, n, 'plus tard');
  await bloquee(
    page, serveur, n,
    'Aucune version du texte n’est validée.',
    'Une fiche dont elle dépend est éteinte ou absente.',
    'Une réponse requise n’est pas validée.',
    'Les droits ont expiré.',
    'Une personne citée n’a pas donné son accord écrit.',
    'faites d’abord une première confirmation.',
    'Il faut 14 jours entre deux allumages.',
  );
  await regarder(page, 'recettes-a-tout-bloque');
});
