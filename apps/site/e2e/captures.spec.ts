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
  // Une capture par nombre d'éléments : 0, 1, 2, 3 et 12.
  ['vide', '/', 'elements-00'],
  ...(['n1', 'n2', 'n3', 'n12'] as const).flatMap((cas) => {
    const n = cas.slice(1).padStart(2, '0');
    return [
      [cas, '/', `elements-${n}`], [cas, '/presse/', `elements-${n}-presse`], [cas, '/parcours/', `elements-${n}-parcours`],
    ] as const;
  }),
  ['photo', '/', 'accueil-photo'],
  ['une-photo', '/', 'une-seule-fiche-photo'],
  ['sans-nom', '/', 'sans-nom'],
] as const;

// Chrome rate parfois une image quand la machine est chargée. Ces essais ne contrôlent rien : on réessaie.
test.describe.configure({ retries: 2 });

for (const [cas, chemin, nom] of VUES) {
  test(`capture : ${nom}`, async ({ page }, infos) => {
    await page.goto(adresse(cas) + chemin);
    await page.screenshot({ path: `captures/${infos.project.name}-${nom}.png`, fullPage: /^(accueil|elements)/.test(nom) });
  });
}
