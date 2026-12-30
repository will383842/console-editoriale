import { expect, test } from '@playwright/test';
import { adresse } from './cas.ts';

// La mise en page se règle avec la largeur : un seul projet suffit, il la change lui-même.
test.skip(({ isMobile }) => isMobile);

const LARGEURS = [320, 640, 768, 1024, 1280, 1920];
const PAGES = ['/', '/presse/', '/parcours/', '/articles/', '/decouvrir/'];

for (const cas of ['n1', 'n2', 'n3', 'n12', 'photo'] as const) {
  test(`${cas} : ni trou ni débordement, de 320 à 1920 px`, async ({ page }) => {
    test.setTimeout(120_000);
    for (const chemin of PAGES) {
      await page.goto(adresse(cas) + chemin);
      for (const largeur of LARGEURS) {
        await page.setViewportSize({ width: largeur, height: 800 });
        const { debord, trous, colonnes } = await page.evaluate(() => {
          const trous: string[] = [];
          const colonnes: number[] = [];
          for (const liste of document.querySelectorAll('.bloc ul')) {
            const cadre = liste.getBoundingClientRect();
            const rangees = new Map<number, DOMRect[]>();
            for (const li of liste.children) {
              const boite = li.getBoundingClientRect();
              const haut = Math.round(boite.top);
              rangees.set(haut, [...(rangees.get(haut) ?? []), boite]);
            }
            for (const boites of rangees.values()) {
              colonnes.push(boites.length);
              const fin = Math.max(...boites.map((b) => b.right));
              if (cadre.right - fin > 1) trous.push(`${liste.closest('section')!.className} : ${boites.length} sur la rangée`);
            }
          }
          return { debord: document.documentElement.scrollWidth - innerWidth, trous, colonnes };
        });
        expect(trous, `${chemin} à ${largeur} px`).toEqual([]);
        expect(debord, `${chemin} dépasse à ${largeur} px`).toBeLessThanOrEqual(0);
        if (largeur === 320) expect(Math.max(...colonnes, 1), chemin).toBe(1);
      }
    }
  });
}

test('n3 : trois cartes côte à côte sur grand écran', async ({ page }) => {
  await page.setViewportSize({ width: 1280, height: 800 });
  await page.goto(adresse('n3') + '/articles/');
  const hauts = await page.locator('.titres li').evaluateAll((l) => l.map((li) => Math.round(li.getBoundingClientRect().top)));
  expect(new Set(hauts).size).toBe(1);
});

test('complet : les transitions sont coupées si le visiteur le demande', async ({ page }) => {
  const duree = () => page.locator('a.suite').first().evaluate((a) => getComputedStyle(a).transitionDuration);
  await page.goto(adresse('complet') + '/');
  expect(await duree()).not.toBe('0s');
  await page.emulateMedia({ reducedMotion: 'reduce' });
  expect(await duree()).toBe('0s');
});
