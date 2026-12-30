/**
 * Essais par l'écran. Chaque essai reçoit sa console et sa base temporaire :
 * rien n'est partagé, l'ordre ne compte pas.
 *
 *   test.use({ fiches: 5000 });            // 24 par défaut, 0 = aucune fiche ni compte à préparer : { vierge: true }
 *   test('…', async ({ page, entrerComme }) => {
 *     await entrerComme('assistant');      // session déjà ouverte, sans passer par l'écran de connexion
 *     await page.goto('/bibliotheque');
 *     await regarder(page, 'bibliotheque'); // capture + contrôle d'accessibilité + largeur
 *   });
 */
import { execFile, spawn } from 'node:child_process';
import { once } from 'node:events';
import { mkdtempSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import path from 'node:path';
import { promisify } from 'node:util';
import AxeBuilder from '@axe-core/playwright';
import { test as origine, expect, type Page } from '@playwright/test';
import type { Role } from '@console/noyau';
import { APPLICATION, AUTONOME } from './chemins';

export { expect };
/** Mot de passe inventé, pour les bases temporaires seulement. */
export const MOT_DE_PASSE = 'une phrase inventée pour les essais';

interface Serveur {
  adresse: string;
  dossier: string;
  jetons: Record<Role, string> | null;
  /** Ce que le serveur a écrit dans le terminal. */
  sortie: () => string;
}
interface Outils {
  /** Nombre de fiches fictives. */
  fiches: number;
  /** Vrai : base jamais ouverte, pour essayer le premier démarrage. */
  vierge: boolean;
  /** Réglages ajoutés à l'environnement du serveur. */
  reglagesServeur: Record<string, string>;
  serveur: Serveur;
  entrerComme: (role: Role) => Promise<void>;
}

export const test = origine.extend<Outils>({
  fiches: [24, { option: true }],
  vierge: [false, { option: true }],
  reglagesServeur: [{}, { option: true }],

  serveur: async ({ fiches, vierge, reglagesServeur }, fournir, infos) => {
    const dossier = mkdtempSync(path.join(tmpdir(), 'console-essai-'));
    let jetons: Serveur['jetons'] = null;
    if (!vierge) {
      const { stdout } = await promisify(execFile)(
        process.execPath,
        ['--import', 'tsx', 'e2e/preparer.ts', dossier, String(fiches), MOT_DE_PASSE],
        { cwd: APPLICATION },
      );
      jetons = JSON.parse(stdout) as Record<Role, string>;
    }
    const port = 4200 + infos.parallelIndex;
    let texte = '';
    const processus = spawn(process.execPath, ['server.js'], {
      cwd: AUTONOME,
      env: { ...process.env, NODE_ENV: 'production', HOSTNAME: '127.0.0.1', PORT: String(port), DONNEES_DIR: dossier, ...reglagesServeur },
    });
    processus.stdout.on('data', (d) => (texte += d));
    processus.stderr.on('data', (d) => (texte += d));
    const fin = once(processus, 'exit');
    const adresse = `http://127.0.0.1:${port}`;
    try {
      await expect
        .poll(() => (processus.exitCode === null ? fetch(`${adresse}/connexion`).then((r) => r.status, () => 0) : 200), { timeout: 20_000 })
        .toBe(200);
      if (processus.exitCode !== null) throw new Error(`La console s’est arrêtée :\n${texte}`);
      await fournir({ adresse, dossier, jetons, sortie: () => texte });
    } finally {
      processus.kill();
      await fin;
      rmSync(dossier, { recursive: true, force: true, maxRetries: 5, retryDelay: 200 });
    }
  },

  baseURL: async ({ serveur }, fournir) => fournir(serveur.adresse),

  entrerComme: async ({ context, serveur }, fournir) =>
    fournir(async (role) => {
      if (!serveur.jetons) throw new Error('Base vierge : aucun compte.');
      await context.clearCookies();
      await context.addCookies([{ name: 'session', value: serveur.jetons[role], url: serveur.adresse, httpOnly: true, sameSite: 'Strict' }]);
    }),
});

/** À appeler sur chaque écran : capture, accessibilité, et rien qui dépasse en largeur. */
export async function regarder(page: Page, nom: string) {
  // Un message arrive en fondu : mesuré en route, son contraste serait faux.
  await page.evaluate(() => Promise.allSettled(document.getAnimations().map((a) => a.finished)).then(() => undefined));
  await page.screenshot({ path: `captures/${test.info().project.name}-${nom}.png`, fullPage: true });
  const { violations } = await new AxeBuilder({ page }).analyze();
  expect(violations.map((v) => `${v.id} : ${v.nodes.map((n) => n.target.join(' ')).join(', ')}`)).toEqual([]);
  expect(await page.evaluate(() => document.documentElement.scrollWidth - window.innerWidth)).toBeLessThanOrEqual(0);
}

/** Le type d'une fiche se choisit parmi les tuiles. */
export async function choisirType(page: Page, code: string) {
  await page.locator(`input[name="type"][value="${code}"]`).check();
}

/** Tout ce qui n'est ni le type, ni le titre, ni le texte. */
export async function ouvrirPrecisions(page: Page) {
  await page.getByText('Ajouter des précisions', { exact: true }).click();
}
