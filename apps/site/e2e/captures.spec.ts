import { test } from '@playwright/test';
import { adresse } from './cas.ts';

// Images à regarder à l'œil : la CI les garde quelques jours. Données fictives seulement.
const VUES = [
  ['complet', '/', 'accueil'],
  ['complet', '/presse/', 'presse'],
  ['complet', '/parcours/', 'parcours'],
  ['complet', '/articles/', 'articles'],
  ['complet', '/contact/', 'contact'],
  ['une', '/', 'une-seule-fiche'],
  ['vide', '/', 'en-preparation'],
] as const;

// Chrome rate parfois une image quand la machine est chargée. Ces essais ne contrôlent rien : on réessaie.
test.describe.configure({ retries: 2 });

for (const [cas, chemin, nom] of VUES) {
  test(`capture : ${nom}`, async ({ page }, infos) => {
    await page.goto(adresse(cas) + chemin);
    await page.screenshot({ path: `captures/${infos.project.name}-${nom}.png`, fullPage: nom === 'accueil' });
  });
}
