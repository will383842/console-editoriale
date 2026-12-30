/** Recettes A, scénario 5 : dépendances en cascade, lancement groupé réussi et refusé. */
import type { Page } from '@playwright/test';
import {
  adresse, ajouter, allumer, appeler, eteindre, expect, ficheEnBase, numeros, photo, regarder, seConnecter, test,
} from './recettes-a-outils';

test.use({ fiches: 0 });
test.describe.configure({ timeout: 90_000 });

const lancer = (page: Page, liste: string[]) => page.goto(`/bibliotheque/lancer?${new URLSearchParams(liste.map((n) => ['n', n]))}`);

async function toutAllumer(page: Page, combien: number) {
  await page.getByRole('button', { name: `Allumer ces ${combien} fiches` }).click();
  await page.getByRole('dialog').getByRole('button', { name: 'Oui, tout allumer' }).click();
  await expect(page.getByText(`${combien} fiches allumées ensemble.`)).toBeVisible();
}

test('une chaîne de dépendances sort de l’export et y revient', async ({ page, entrerComme }) => {
  await entrerComme('proprietaire');
  const a = await ajouter(page, { titre: 'Base' });
  const b = await ajouter(page, { titre: 'Milieu', dependances: a });
  const c = await ajouter(page, { titre: 'Sommet', dependances: b });
  await lancer(page, [c, a, b]);
  await toutAllumer(page, 3);
  expect((await numeros(page)).sort()).toEqual([a, b, c].sort());

  await eteindre(page, a);
  // Les deux autres ne s'éteignent pas, mais sont signalées et ne sortent plus.
  await expect(page.getByRole('heading', { name: 'À nettoyer' })).toBeVisible();
  for (const n of [b, c]) await expect(page.getByRole('main').getByRole('link', { name: n })).toBeVisible();
  await regarder(page, 'recettes-a-cascade');
  expect(await numeros(page)).toEqual([]);
  for (const n of [b, c]) {
    await page.goto(adresse(n));
    await expect(page.getByRole('heading', { name: 'Allumée, mais retenue' })).toBeVisible();
  }
  await page.goto('/');
  await expect(page.getByRole('heading', { name: /Allumées, mais retenues/ })).toBeVisible();
  await regarder(page, 'recettes-a-aujourdhui-retenues');
});

test('deux fiches qui dépendent l’une de l’autre s’allument ensemble seulement', async ({ page, entrerComme }) => {
  await entrerComme('proprietaire');
  const a = await ajouter(page, { titre: 'Aller' });
  const b = await ajouter(page, { titre: 'Retour', dependances: a });
  await page.goto(`${adresse(a)}/modifier`);
  await page.getByText('Liens avec d’autres fiches').click();
  await page.getByLabel('Fiches nécessaires').fill(b);
  await page.getByRole('button', { name: 'Enregistrer' }).click();
  await expect(page.getByText('Changements enregistrés.')).toBeVisible();
  await lancer(page, [a, b]);
  await toutAllumer(page, 2);
  expect((await numeros(page)).sort()).toEqual([a, b].sort());
  await eteindre(page, a);
  expect(await numeros(page)).toEqual([]);
});

test('une seule fiche qui bloque : aucune ne s’allume', async ({ page, serveur, entrerComme }) => {
  await entrerComme('proprietaire');
  const a = await ajouter(page, { titre: 'Prête une' });
  const b = await ajouter(page, { titre: 'Prête deux' });
  const c = await ajouter(page, { titre: 'Pas validée', valider: false });
  await lancer(page, [a, b, c]);
  await expect(page.getByText('1 fiche sur 3 bloque.')).toBeVisible();
  await expect(page.getByRole('button', { name: /^Allumer ces/ })).toHaveCount(0);
  await regarder(page, 'recettes-a-groupe-refuse');

  const avant = photo(serveur.dossier);
  const direct = await appeler(serveur, serveur.jetons!.proprietaire, 'lancerGroupe', {
    avant: { fiche: [a, b, c].map((n) => `${n}:${ficheEnBase(serveur.dossier, n).revision}`) },
  });
  expect(direct.texte).toContain(`${c} : Aucune version du texte`);
  expect(photo(serveur.dossier)).toBe(avant);
});

test('une fiche a changé depuis l’affichage : tout le lancement est refusé', async ({ page, context, serveur, entrerComme }) => {
  await entrerComme('proprietaire');
  const a = await ajouter(page, { titre: 'Stable' });
  const b = await ajouter(page, { titre: 'Changeante' });
  await lancer(page, [a, b]);
  const autre = await context.newPage();
  await autre.goto(`${adresse(b)}/modifier`);
  await autre.getByLabel('Texte public').fill('Mots changés dans un autre onglet.');
  await autre.getByRole('button', { name: 'Enregistrer' }).click();
  await expect(autre.getByText('Changements enregistrés.')).toBeVisible();

  await page.getByRole('button', { name: 'Allumer ces 2 fiches' }).click();
  await page.getByRole('dialog').getByRole('button', { name: 'Oui, tout allumer' }).click();
  await expect(page.getByText('La fiche a changé depuis que vous l’avez ouverte.')).toBeVisible();
  for (const n of [a, b]) expect(ficheEnBase(serveur.dossier, n).allumee).toBe(0);
});

test('le groupe lève la règle des 14 jours, et elle seule ; il compte pour la suite', async ({ page, serveur, entrerComme, horloge }) => {
  await entrerComme('proprietaire');
  const deja = await ajouter(page, { titre: 'Déjà' });
  await allumer(page, deja);
  const a = await ajouter(page, { titre: 'Groupe une' });
  const b = await ajouter(page, { titre: 'Groupe deux' });
  const apres = await ajouter(page, { titre: 'Après' });
  // Un « groupe » d'une seule fiche ne contourne pas la règle.
  await lancer(page, [a]);
  await expect(page.getByText('Il faut 14 jours entre deux allumages.')).toBeVisible();
  const seule = await appeler(serveur, serveur.jetons!.proprietaire, 'lancerGroupe', {
    avant: { fiche: [a, a].map((n) => `${n}:${ficheEnBase(serveur.dossier, n).revision}`) },
  });
  expect(seule.texte).toContain('Il faut 14 jours');
  expect(ficheEnBase(serveur.dossier, a).allumee).toBe(0);

  horloge.jours(1);
  await seConnecter(page);
  await expect(page.getByRole('heading', { level: 1, name: 'Aujourd’hui' })).toBeVisible();
  await lancer(page, [a, b]);
  await toutAllumer(page, 2);
  await page.goto(adresse(apres));
  await expect(page.getByText('Il faut 14 jours entre deux allumages.')).toBeVisible();
});
