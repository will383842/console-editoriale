/**
 * Recettes A, scénario 2 : le fil complet. Ajouter, valider, allumer, exporter, construire
 * le site public, éteindre, exporter, reconstruire. Le contenu doit avoir disparu partout.
 */
import AxeBuilder from '@axe-core/playwright';
import { readFileSync } from 'node:fs';
import type { Page } from '@playwright/test';
import { ajouter, eteindre, expect, exporter, niveau, regarder, test, adresse } from './recettes-a-outils';
import { construireSite, fichiers, retrouves, servir } from './recettes-a-site';

test.use({ fiches: 0 });
test.describe.configure({ timeout: 240_000 });

/** Des mots qui n'existent nulle part ailleurs, sans caractère que le HTML changerait. */
const M = {
  billet: { titre: 'Travail QZBILLET', titrePublic: 'Billet public QZBILLETPUB', texte: 'Texte sorti QZBILLETTEXTE, mot pour mot.' },
  preuve: { titre: 'Travail QZPREUVE', titrePublic: 'Preuve publique QZPREUVEPUB', texte: 'Preuve sortie QZPREUVETEXTE.' },
  plusTard: { titre: 'Travail QZTARD', titrePublic: 'Public QZTARDPUB', texte: 'Texte QZTARDTEXTE.' },
  jamais: { titre: 'Travail QZJAMAIS', titrePublic: 'Public QZJAMAISPUB', texte: 'Texte QZJAMAISTEXTE.' },
  eteinte: { titre: 'Travail QZETEINTE', titrePublic: 'Public QZETEINTEPUB', texte: 'Texte QZETEINTETEXTE.' },
};
const mots = (f: { titre: string; titrePublic: string; texte: string }, numero: string) => [
  numero,
  f.titre.split(' ')[1]!,
  `${f.titre.split(' ')[1]!}PUB`,
  `${f.titre.split(' ')[1]!}TEXTE`,
];
const RESERVE = ['QZRESUME', 'QZSOURCE', 'QZETIQUETTE', 'QZSIGNAL', 'QZRISQUE', 'QZSUITE'];

async function ajouterReserve(page: Page, numero: string) {
  await page.goto(`${adresse(numero)}/modifier`);
  await page.getByLabel('Résumé').fill('Résumé QZRESUME');
  await page.getByLabel('Source').fill('Source QZSOURCE');
  await page.getByLabel('Étiquettes').fill('QZETIQUETTE');
  await page.getByText('Suivi', { exact: true }).click();
  await page.getByLabel('Signal').fill('QZSIGNAL');
  await page.getByLabel('Risque').fill('QZRISQUE');
  await page.getByRole('button', { name: 'Enregistrer' }).click();
  await expect(page.getByText('Changements enregistrés.')).toBeVisible();
}

async function exporterVersLeSite(page: Page, fichierDuSite: string) {
  const recu = await exporter(page);
  await expect(page.getByText('Le fichier du site est à jour.')).toBeVisible();
  expect(readFileSync(fichierDuSite, 'utf8')).toBe(recu.texte);
  return recu;
}

test('une fiche du début à la fin, jusqu’au site construit puis reconstruit', async ({ page, entrerComme, reglagesServeur, isMobile }, infos) => {
  const fichierDuSite = reglagesServeur.EXPORT_PUBLIC!;
  const port = 4300 + infos.parallelIndex;
  await entrerComme('proprietaire');

  const billet = await ajouter(page, { type: 'article-de-blog', ...M.billet });
  await ajouterReserve(page, billet);
  const preuve = await ajouter(page, { ...M.preuve });
  const plusTard = await ajouter(page, { type: 'article-de-blog', ...M.plusTard });
  await niveau(page, plusTard, 'plus tard');
  const jamais = await ajouter(page, { type: 'article-de-blog', ...M.jamais });
  await niveau(page, jamais, 'plus tard', 'jamais');
  const eteinte = await ajouter(page, { type: 'article-de-blog', ...M.eteinte });
  // Un texte en attente sur la fiche allumée ne doit pas sortir non plus.
  await page.goto(`/bibliotheque/lancer?n=${billet}&n=${preuve}`);
  await page.getByRole('button', { name: 'Allumer ces 2 fiches' }).click();
  await page.getByRole('dialog').getByRole('button', { name: 'Oui, tout allumer' }).click();
  await expect(page.getByText('2 fiches allumées ensemble.')).toBeVisible();
  await page.goto(`${adresse(billet)}/modifier`);
  await page.getByLabel('Texte public').fill('Brouillon QZSUITE, pas validé.');
  await page.getByRole('button', { name: 'Enregistrer' }).click();
  await expect(page.getByText('Changements enregistrés.')).toBeVisible();

  const caches = [...mots(M.plusTard, plusTard), ...mots(M.jamais, jamais), ...mots(M.eteinte, eteinte), ...RESERVE];

  // ——— Avant d'éteindre.
  const premier = await exporterVersLeSite(page, fichierDuSite);
  expect(premier.elements.map((e) => e.numero).sort()).toEqual([billet, preuve].sort());
  expect(caches.filter((m) => premier.texte.includes(m))).toEqual([]);

  const avant = infos.outputPath('site-avant');
  await construireSite(fichierDuSite, avant);
  expect(retrouves(avant, caches)).toEqual([]);
  // Témoin : la recherche trouve bien ce qui est sorti.
  expect(retrouves(avant, ['QZBILLETTEXTE', 'QZPREUVETEXTE']).length).toBeGreaterThanOrEqual(2);

  const pageBillet = `/articles/${billet.toLowerCase()}/`;
  await servir(avant, port, async (site) => {
    const contexte = await page.context().browser()!.newContext({ viewport: page.viewportSize(), isMobile });
    const visiteur = await contexte.newPage();
    await visiteur.goto(site + pageBillet);
    await expect(visiteur.getByRole('heading', { level: 1 })).toHaveText(M.billet.titrePublic);
    await expect(visiteur.getByText(M.billet.texte)).toBeVisible();
    const donnees = JSON.parse((await visiteur.locator('script[type="application/ld+json"]').textContent())!);
    expect(donnees).toMatchObject({ '@type': 'Article', headline: M.billet.titrePublic });
    await visiteur.screenshot({ path: `captures/${infos.project.name}-recettes-a-site-avant.png`, fullPage: true });
    expect((await new AxeBuilder({ page: visiteur }).analyze()).violations).toEqual([]);
    expect(await (await fetch(`${site}/sitemap.xml`)).text()).toContain(`https://exemple.test${pageBillet}`);
    await contexte.close();
  });

  // ——— Éteindre le billet, exporter, reconstruire.
  await eteindre(page, billet);
  await regarder(page, 'recettes-a-eteinte');
  const second = await exporterVersLeSite(page, fichierDuSite);
  expect(second.elements.map((e) => e.numero)).toEqual([preuve]);

  const apres = infos.outputPath('site-apres');
  await construireSite(fichierDuSite, apres);
  expect(retrouves(apres, [...mots(M.billet, billet), ...caches])).toEqual([]);
  expect(retrouves(apres, ['QZPREUVETEXTE']).length).toBeGreaterThan(0);
  await servir(apres, port, async (site) => {
    expect((await fetch(site + pageBillet)).status).toBe(404);
    const plan = await (await fetch(`${site}/sitemap.xml`)).text();
    expect(plan).toContain('https://exemple.test/');
    expect(plan).not.toContain('/articles/');
  });

  // ——— Tout éteindre : le site redevient neutre.
  await eteindre(page, preuve);
  expect((await exporterVersLeSite(page, fichierDuSite)).elements).toEqual([]);
  const vide = infos.outputPath('site-vide');
  await construireSite(fichierDuSite, vide);
  expect(retrouves(vide, [...mots(M.billet, billet), ...mots(M.preuve, preuve), ...caches, 'ld+json'])).toEqual([]);
  expect(fichiers(vide).map((f) => f.nom).filter((n) => /sitemap|robots/.test(n))).toEqual([]);
  expect(fichiers(vide).find((f) => f.nom === 'index.html')!.contenu.toString()).toContain('Site en préparation');
});
