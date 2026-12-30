/** Lot 11 : ce que la refonte visuelle promet. Données fictives. */
import { expect, regarder, test } from './commun';

const ECRANS = [
  ['/', 'aujourdhui'], ['/?voir=a-valider', 'tout-voir'], ['/bibliotheque', 'fiches'], ['/bibliotheque?vue=liste&statut=pret', 'liste'],
  ['/bibliotheque?q=introuvable', 'rien'], ['/bibliotheque/ajouter', 'ajouter'], ['/fiches/VID-0001', 'allumee'],
  ['/fiches/PRE-0001', 'a-valider'], ['/fiches/VID-0001/modifier', 'modifier'], ['/usages', 'usages'],
  ['/sorties?support=site&fiche=VID-0001', 'sortie'], ['/donnees', 'donnees'], ['/donnees/importer', 'importer'],
  ['/donnees/restaurer', 'restaurer'], ['/reglages', 'reglages'], ['/reglages/comptes', 'comptes'],
  ['/reglages/types', 'types'], ['/fiches/ZZZ-9999', 'introuvable'],
] as const;

test.describe('thème sombre', () => {
  test.use({ colorScheme: 'dark' });
  test('chaque écran garde ses contrastes et sa largeur', async ({ page, entrerComme }) => {
    test.setTimeout(120_000);
    await page.goto('/connexion');
    await regarder(page, 'visuel-sombre-connexion');
    await entrerComme('proprietaire');
    for (const [chemin, nom] of ECRANS) {
      await page.goto(chemin);
      await regarder(page, `visuel-sombre-${nom}`);
    }
  });
});

test.describe('500 fiches', () => {
  test.use({ fiches: 500 });

  test('le menu reste à l’écran en bas d’une longue page', async ({ page, entrerComme }) => {
    await entrerComme('proprietaire');
    await page.goto('/bibliotheque');
    await page.evaluate(() => window.scrollTo(0, document.body.scrollHeight));
    await expect(page.getByRole('navigation', { name: 'Menu principal' }).getByRole('link', { name: 'Fiches' })).toBeInViewport();
  });

  test('les pastilles comptent juste, et la vue suit les filtres', async ({ page, entrerComme }) => {
    await entrerComme('proprietaire');
    await page.goto('/bibliotheque');
    await expect(page.getByText('500 fiches', { exact: true })).toBeVisible();
    await page.getByRole('link', { name: 'Liste', exact: true }).click();
    await expect(page).toHaveURL(/vue=liste/);
    const pastille = page.getByRole('navigation', { name: 'Statut' }).getByRole('link', { name: /Prêtes/ });
    const nombre = /\d+/.exec((await pastille.textContent())!)![0];
    await pastille.click();
    await expect(page).toHaveURL(/statut=pret/);
    await expect(page).toHaveURL(/vue=liste/);
    await expect(page.getByText(`${nombre} fiches`, { exact: true })).toBeVisible();
    await page.getByRole('link', { name: 'Suivante' }).click();
    await expect(page).toHaveURL(/page=2/);
    await expect(page).toHaveURL(/vue=liste/);
  });

  test('« Aujourd’hui » reste court, et « Tout voir » montre tout', async ({ page, entrerComme }) => {
    await entrerComme('proprietaire');
    await page.goto('/');
    const bloc = page.locator('#a-valider');
    await expect(bloc.getByRole('listitem')).toHaveCount(3);
    const liens = await page.getByRole('main').locator('a[href^="/fiches/"]').evaluateAll((l) => l.map((a) => a.getAttribute('href')));
    expect(new Set(liens).size, 'une fiche montrée deux fois').toBe(liens.length);
    await bloc.getByRole('link', { name: /Tout voir/ }).click();
    await expect(page.getByRole('heading', { level: 1, name: 'Attendent votre oui' })).toBeVisible();
    await page.getByRole('link', { name: 'Suivante' }).click();
    await expect(page.getByText(/^Page 2 sur/)).toBeVisible();
  });
});
