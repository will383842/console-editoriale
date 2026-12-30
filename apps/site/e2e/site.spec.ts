import AxeBuilder from '@axe-core/playwright';
import { expect, test, type Page } from '@playwright/test';
import { adresse, CAS, type NomCas } from './cas.ts';

/** Toutes les pages atteintes en suivant les liens du site. */
async function parcourir(page: Page, cas: NomCas, verifier: (chemin: string) => Promise<void>) {
  const aVoir = new Set(['/']);
  for (const chemin of aVoir) {
    const reponse = await page.goto(adresse(cas) + chemin);
    expect(reponse?.status(), chemin).toBe(200);
    for (const href of await page.locator('a[href^="/"]').evaluateAll((l) => l.map((a) => a.getAttribute('href')!))) {
      aVoir.add(href);
    }
    await verifier(chemin);
  }
  return [...aVoir].sort();
}

const robots = (page: Page) => page.locator('meta[name="robots"]').getAttribute('content');

for (const cas of Object.keys(CAS) as NomCas[]) {
  test(`${cas} : chaque page est accessible, sans script, cookie ni appel à un tiers`, async ({ page, context }) => {
    test.setTimeout(180_000);
    const ailleurs: string[] = [];
    const erreurs: string[] = [];
    page.on('request', (r) => { if (!r.url().startsWith(adresse(cas))) ailleurs.push(r.url()); });
    page.on('console', (m) => { if (m.type() === 'error') erreurs.push(m.text()); });
    page.on('pageerror', (e) => erreurs.push(e.message));

    await parcourir(page, cas, async (chemin) => {
      // L'outil de contrôle a besoin d'injecter son script.
      const axe = await new AxeBuilder({ page }).withTags(['wcag2a', 'wcag2aa', 'wcag21aa', 'wcag22aa', 'best-practice']).analyze();
      expect(axe.violations.map((v) => `${v.id} : ${v.nodes[0]?.html}`), chemin).toEqual([]);
      expect(await page.locator('script:not([type="application/ld+json"])').count(), chemin).toBe(0);
      expect(await page.locator('h1').count(), chemin).toBe(1);
      const debord = await page.evaluate(() => document.documentElement.scrollWidth - document.documentElement.clientWidth);
      expect(debord, `${chemin} dépasse en largeur`).toBeLessThanOrEqual(0);
      for (const lien of await page.locator('a[href^="http"]').all()) {
        await expect(lien).toHaveAttribute('rel', 'noopener noreferrer');
      }
    });
    expect(ailleurs).toEqual([]);
    expect(erreurs).toEqual([]);
    expect(await context.cookies()).toEqual([]);
  });
}

for (const cas of ['vide'] as const) {
  test(`${cas} : page « en préparation », non indexée`, async ({ page, request }) => {
    const pages = await parcourir(page, cas, async () => {});
    expect(pages).toEqual(['/']);
    await expect(page.getByRole('heading', { level: 1 })).toHaveText('Site en préparation');
    expect(await robots(page)).toBe('noindex, nofollow');
    await expect(page.locator('link[rel="canonical"], script, header')).toHaveCount(0);
    const html = await page.content();
    for (const interdit of ['SECRET-RESERVE', 'Camille', 'pirate']) expect(html).not.toContain(interdit);
    for (const chemin of ['/sitemap.xml', '/robots.txt', '/presse/', '/articles/']) {
      expect((await request.get(adresse(cas) + chemin)).status(), chemin).toBe(404);
    }
  });
}

test('une fiche : seules les pages utiles existent, sans indexation', async ({ page, request }) => {
  const pages = await parcourir(page, 'une', async () => {
    expect(await robots(page)).toBe('noindex, nofollow');
    await expect(page.locator('script')).toHaveCount(0);
  });
  expect(pages).toEqual(['/', '/parcours/']);
  await expect(page.getByRole('heading', { level: 2 })).toHaveText(['Convictions']);
  for (const chemin of ['/sitemap.xml', '/robots.txt', '/presse/', '/contact/', '/mentions-legales/']) {
    expect((await request.get(adresse('une') + chemin)).status(), chemin).toBe(404);
  }
});

test('complet : indexation, données structurées, sitemap et image de partage', async ({ page, request }) => {
  const base = adresse('complet');
  await page.goto(base + '/');
  expect(await robots(page)).toBe('index, follow');
  await expect(page.locator('link[rel="canonical"]')).toHaveAttribute('href', 'https://exemple.test/');
  const personne = JSON.parse((await page.locator('script[type="application/ld+json"]').textContent())!);
  expect(personne).toMatchObject({ '@type': 'Person', name: 'Camille Exemple' });

  await page.goto(base + '/articles/');
  await page.getByRole('heading', { level: 3 }).first().getByRole('link').click();
  const article = JSON.parse((await page.locator('script[type="application/ld+json"]').textContent())!);
  expect(article['@type']).toBe('Article');
  expect(article.headline).toBe(await page.getByRole('heading', { level: 1 }).textContent());
  await expect(page.getByText('Cette dernière phrase marque la fin du texte entier.')).toBeVisible();

  const plan = await (await request.get(base + '/sitemap.xml')).text();
  const adresses = [...plan.matchAll(/<loc>https:\/\/exemple\.test([^<]+)<\/loc>/g)].map((m) => m[1]!);
  expect(adresses).toContain('/mentions-legales/');
  for (const chemin of adresses) expect((await request.get(base + chemin)).status(), chemin).toBe(200);
  expect(await (await request.get(base + '/robots.txt')).text()).toContain('Sitemap: https://exemple.test/sitemap.xml');

  const image = await request.get(base + '/partage.png');
  expect(image.headers()['content-type']).toBe('image/png');
  expect((await image.body()).readUInt32BE(16)).toBe(1200);
});

test('complet : la presse ne montre jamais le texte entier', async ({ page }) => {
  await page.goto(adresse('complet') + '/presse/');
  await expect(page.getByRole('heading', { level: 2 })).toHaveText(['Articles de presse', 'Interviews', 'Podcasts', 'Vidéos']);
  await expect(page.getByText('Cette dernière phrase')).toHaveCount(0);
  await expect(page.locator('a.original').first()).toHaveAttribute('href', /^https:\/\/exemple\.test\/original\//);
});

test('complet : l’accueil résume les longs textes, la rubrique les donne en entier', async ({ page }) => {
  await page.goto(adresse('complet') + '/');
  await expect(page.getByText('Cette dernière phrase')).toHaveCount(0);
  await page.goto(adresse('complet') + '/parcours/');
  await expect(page.getByText('Cette dernière phrase').first()).toBeVisible();
});

test('une adresse inconnue : page en français, sans script', async ({ page }) => {
  const reponse = await page.goto(adresse('complet') + '/nulle-part/');
  expect(reponse?.status()).toBe(404);
  await expect(page.getByRole('heading', { level: 1 })).toHaveText('Page introuvable');
  await expect(page.locator('script')).toHaveCount(0);
});

test('complet : entrée par public', async ({ page }) => {
  await page.goto(adresse('complet') + '/');
  await page.getByRole('navigation', { name: 'Choisir votre entrée' }).getByRole('link', { name: 'Médias' }).click();
  await expect(page.getByRole('heading', { level: 1 })).toHaveText('Médias');
  expect(await robots(page)).toBe('noindex, nofollow');
});

test('complet : clavier et cibles de 44 px', async ({ page, isMobile }) => {
  await page.goto(adresse('complet') + '/');
  await page.keyboard.press('Tab');
  await expect(page.getByRole('link', { name: 'Aller au contenu' })).toBeFocused();
  await page.keyboard.press('Enter');
  await expect(page.locator('main')).toBeFocused();
  if (!isMobile) return;
  for (const chemin of ['/', '/presse/', '/articles/', '/contact/']) {
    await page.goto(adresse('complet') + chemin);
    for (const lien of await page.locator('a:not(.evitement)').all()) {
      const boite = (await lien.boundingBox())!;
      expect(boite.height, `${chemin} ${await lien.textContent()}`).toBeGreaterThanOrEqual(44);
      expect(boite.width).toBeGreaterThanOrEqual(24);
    }
  }
});

test('complet : affichage rapide et stable', async ({ page, context, isMobile }) => {
  if (isMobile) {
    // Un téléphone modeste sur un réseau lent : 1,6 Mbit/s, 150 ms, processeur 4 fois plus lent.
    const cdp = await context.newCDPSession(page);
    await cdp.send('Network.enable');
    await cdp.send('Network.emulateNetworkConditions', { offline: false, latency: 150, downloadThroughput: 200_000, uploadThroughput: 90_000 });
    await cdp.send('Emulation.setCPUThrottlingRate', { rate: 4 });
  }
  for (const chemin of ['/', '/presse/', '/parcours/']) {
    await page.goto(adresse('complet') + chemin, { waitUntil: 'networkidle' });
    const { lcp, cls } = await page.evaluate(
      () => new Promise<{ lcp: number; cls: number }>((fini) => {
        let lcp = 0;
        let cls = 0;
        new PerformanceObserver((l) => { for (const e of l.getEntries()) lcp = e.startTime; })
          .observe({ type: 'largest-contentful-paint', buffered: true });
        new PerformanceObserver((l) => {
          for (const e of l.getEntries() as unknown as { value: number }[]) cls += e.value;
        }).observe({ type: 'layout-shift', buffered: true });
        setTimeout(() => fini({ lcp, cls }), 500);
      }),
    );
    expect(lcp, chemin).toBeLessThan(1800);
    expect(cls, chemin).toBe(0);
  }
});

test('balises : tout est affiché comme du texte', async ({ page }) => {
  await parcourir(page, 'balises', async (chemin) => {
    expect(await page.evaluate(() => (window as unknown as { pirate?: number }).pirate), chemin).toBeUndefined();
    await expect(page.locator('main img, main b, [onerror]')).toHaveCount(0);
  });
  await page.goto(adresse('balises') + '/presse/');
  await expect(page.getByRole('heading', { level: 3 })).toContainText('<script>');
  await expect(page.locator('.nom')).toHaveText('<b>Camille</b> Exemple');
});

test('complet : l’accueil reste court', async ({ page, isMobile }) => {
  await page.goto(adresse('complet') + '/');
  // Toutes les rubriques remplies : la hauteur reste bornée.
  const ecrans = await page.evaluate(() => document.documentElement.scrollHeight / innerHeight);
  expect(ecrans).toBeLessThan(isMobile ? 7 : 4.5);
});

test('photo : affichée en haut, sans décaler la page, et seulement si elle existe', async ({ page, request }) => {
  await page.goto(adresse('photo') + '/', { waitUntil: 'networkidle' });
  const photo = page.getByRole('img', { name: 'Silhouette fictive' });
  await expect(photo).toBeVisible();
  expect((await request.get(adresse('photo') + '/photo-accueil.png')).status()).toBe(200);
  const { lcp, cls } = await page.evaluate(
    () => new Promise<{ lcp: number; cls: number }>((fini) => {
      let lcp = 0;
      let cls = 0;
      new PerformanceObserver((l) => { for (const e of l.getEntries()) lcp = e.startTime; })
        .observe({ type: 'largest-contentful-paint', buffered: true });
      new PerformanceObserver((l) => {
        for (const e of l.getEntries() as unknown as { value: number }[]) cls += e.value;
      }).observe({ type: 'layout-shift', buffered: true });
      setTimeout(() => fini({ lcp, cls }), 500);
    }),
  );
  expect(lcp).toBeLessThan(1800);
  expect(cls).toBe(0);
  await page.goto(adresse('complet') + '/');
  await expect(page.locator('img')).toHaveCount(0);
  expect((await request.get(adresse('complet') + '/photo-accueil.png')).status()).toBe(404);
});
