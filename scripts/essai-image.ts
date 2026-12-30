/**
 * Essai des deux images, avec des données fictives :
 *   démarrer, créer le compte, ajouter une fiche, sauvegarder, détruire le
 *   conteneur ET ses données, restaurer, retrouver la fiche.
 *
 *   pnpm --filter outils essai:image
 *
 * Docker et le navigateur de Playwright sont nécessaires. `ESSAI_CONSTRUCTION`
 * ajoute des options à « docker build » (ex. : --build-arg CORRECTIFS=non).
 */
import assert from 'node:assert/strict';
import { execFileSync, spawnSync } from 'node:child_process';
import { chmodSync, mkdirSync, mkdtempSync, readdirSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import path from 'node:path';
import { setTimeout as attendre } from 'node:timers/promises';
import { fileURLToPath } from 'node:url';
import { chromium, devices, type Browser } from '@playwright/test';
import { build } from 'esbuild';

const RACINE = fileURLToPath(new URL('..', import.meta.url));
const CAPTURES = path.join(RACINE, 'apps/console/captures');
const CONSOLE = 'console-editoriale/console:essai';
const SITE = 'console-editoriale/site:essai';
const NOM = `essai-${process.pid}`;
const MOT_DE_PASSE = 'une phrase inventée pour les essais';
const AUTRE_MOT_DE_PASSE = 'une autre phrase inventée';
const TITRE = 'Vidéo fictive de Camille Exemple';
const DURCI = ['--read-only', '--tmpfs', '/tmp', '--cap-drop', 'ALL', '--security-opt', 'no-new-privileges:true'];

const dossier = mkdtempSync(path.join(tmpdir(), 'essai-image-'));
const conteneurs: string[] = [];
const volumes: string[] = [];

const docker = (...args: string[]) =>
  execFileSync('docker', args, { cwd: RACINE, encoding: 'utf8', stdio: ['pipe', 'pipe', 'inherit'] }).trim();
const etape = (texte: string) => console.log(`— ${texte}`);

function construire(image: string, ...options: string[]) {
  const supplement = process.env.ESSAI_CONSTRUCTION?.split(' ').filter(Boolean) ?? [];
  execFileSync('docker', ['build', ...supplement, ...options, '-t', image, '.'], { cwd: RACINE, stdio: 'inherit' });
}

async function sain(nom: string) {
  for (let i = 0; i < 120; i++) {
    const etat = docker('inspect', nom, '--format', '{{.State.Status}} {{.State.Health.Status}}');
    if (etat === 'running healthy') return;
    assert.ok(!etat.startsWith('exited'), `Le conteneur ${nom} s’est arrêté.`);
    await attendre(500);
  }
  assert.fail(`Le conteneur ${nom} n’est pas sain.`);
}

/** Démarre et rend l'adresse (port libre, sur cet ordinateur seulement). */
async function demarrer(nom: string, image: string, port: number, ...options: string[]) {
  conteneurs.push(nom);
  docker('run', '-d', '--name', nom, ...DURCI, '-p', `127.0.0.1::${port}`, ...options, image);
  await sain(nom);
  return `http://${docker('port', nom, String(port)).split('\n')[0]}`;
}

function volume(nom: string) {
  volumes.push(nom);
  docker('volume', 'create', nom);
  return nom;
}

async function capturer(navigateur: Browser, adresse: string, chemin: string, nom: string) {
  for (const [appareil, options] of [
    ['ordinateur', { viewport: { width: 1280, height: 800 } }],
    ['telephone', { ...devices['Pixel 7'], viewport: { width: 375, height: 740 } }],
  ] as const) {
    const page = await navigateur.newPage(options);
    await page.goto(adresse + chemin);
    await page.screenshot({ path: path.join(CAPTURES, `${appareil}-service-${nom}.png`), fullPage: true });
    assert.ok(
      (await page.evaluate(() => document.documentElement.scrollWidth - window.innerWidth)) <= 0,
      `L’écran ${nom} dépasse en largeur (${appareil}).`,
    );
    await page.close();
  }
}

async function connecter(navigateur: Browser, adresse: string, motDePasse: string) {
  const page = await navigateur.newPage();
  await page.goto(`${adresse}/connexion`);
  await page.getByLabel('Identifiant').fill('camille');
  await page.getByLabel('Mot de passe').fill(motDePasse);
  await page.getByRole('button', { name: 'Se connecter' }).click();
  await page.getByRole('heading', { level: 1, name: 'Aujourd’hui' }).waitFor();
  return page;
}

let navigateur: Browser | undefined;
try {
  etape('Construction des deux images');
  construire(CONSOLE, '-f', 'Dockerfile');
  construire(SITE, '-f', 'docker/site.Dockerfile');
  for (const image of [CONSOLE, SITE]) {
    const utilisateur = docker('image', 'inspect', image, '--format', '{{.Config.User}}');
    assert.ok(!['', '0', 'root'].includes(utilisateur), `${image} tourne sans restriction.`);
  }
  await build({
    absWorkingDir: fileURLToPath(new URL('.', import.meta.url)),
    entryPoints: ['essai/fiche.ts'],
    outfile: path.join(dossier, 'essai/fiche.mjs'),
    bundle: true,
    platform: 'node',
    format: 'esm',
    external: ['better-sqlite3'],
  });
  chmodSync(dossier, 0o755);
  const montage = ['-v', `${path.join(dossier, 'essai')}:/app/apps/console/essai:ro`];
  mkdirSync(CAPTURES, { recursive: true });
  navigateur = await chromium.launch();

  etape('Premier démarrage et création du compte');
  const v1 = volume(`${NOM}-1`);
  const c1 = `${NOM}-console-1`;
  let adresse = await demarrer(c1, CONSOLE, 3000, '-v', `${v1}:/donnees`, ...montage);
  await capturer(navigateur, adresse, '/premier-demarrage', 'premier-demarrage');
  const code = /ce code :\s*(\S+)/.exec(docker('logs', c1))?.[1];
  assert.ok(code, 'Le code de premier démarrage n’est pas affiché.');
  const page = await navigateur.newPage();
  await page.goto(`${adresse}/premier-demarrage`);
  await page.getByLabel('Code du terminal').fill(code);
  await page.getByLabel('Votre nom').fill('Camille Exemple');
  await page.getByLabel('Identifiant').fill('camille');
  await page.getByLabel('Mot de passe').fill(MOT_DE_PASSE);
  await page.getByRole('button', { name: 'Créer le compte' }).click();
  await page.getByRole('heading', { level: 1, name: 'Aujourd’hui' }).waitFor();
  await page.close();

  etape('Ajout d’une fiche, puis sauvegarde');
  const numero = docker('exec', c1, 'node', 'essai/fiche.mjs', 'ajouter', TITRE);
  const sauvegarde = docker('exec', c1, 'node', 'outils/sauvegarder.mjs');
  docker('cp', `${c1}:${sauvegarde}`, path.join(dossier, 'sauvegarde.sqlite'));
  chmodSync(path.join(dossier, 'sauvegarde.sqlite'), 0o644);
  const restauration = (v: string) => [
    'run', '--rm', ...DURCI, '-v', `${v}:/donnees`, '-v', `${dossier}:/entree:ro`,
    CONSOLE, 'node', 'outils/restaurer.mjs', '/entree/sauvegarde.sqlite',
  ];
  const refus = spawnSync('docker', restauration(v1), { encoding: 'utf8' });
  assert.equal(refus.status, 1, 'La restauration doit être refusée, console allumée.');
  assert.match(refus.stderr, /allumée/);

  etape('Le contrôle de santé ne dit rien, et l’arrêt est propre');
  assert.equal(docker('inspect', c1, '--format', '{{range .State.Health.Log}}{{.Output}}{{end}}'), '');
  docker('stop', c1);
  // 0, ou 143 (arrêt demandé). 137 voudrait dire : tué de force.
  assert.ok(['0', '143'].includes(docker('inspect', c1, '--format', '{{.State.ExitCode}}')), 'Arrêt brutal.');

  etape('Destruction du conteneur et des données, puis restauration');
  docker('rm', c1);
  docker('volume', 'rm', v1);
  const v2 = volume(`${NOM}-2`);
  console.log(docker(...restauration(v2)));
  const c2 = `${NOM}-console-2`;
  adresse = await demarrer(c2, CONSOLE, 3000, '-v', `${v2}:/donnees`, ...montage);
  assert.ok(!docker('logs', c2).includes('Premier démarrage'), 'Le compte n’est pas revenu.');
  assert.equal(docker('exec', c2, 'node', 'essai/fiche.mjs', 'lire', numero), TITRE);
  await capturer(navigateur, adresse, '/connexion', 'connexion');
  await (await connecter(navigateur, adresse, MOT_DE_PASSE)).close();

  etape('Mot de passe perdu');
  execFileSync('docker', ['exec', '-i', c2, 'node', 'outils/mot-de-passe.mjs', 'camille'], {
    input: `${AUTRE_MOT_DE_PASSE}\n`,
    stdio: ['pipe', 'inherit', 'inherit'],
  });
  const apres = await connecter(navigateur, adresse, AUTRE_MOT_DE_PASSE);
  await apres.screenshot({ path: path.join(CAPTURES, 'ordinateur-service-apres-restauration.png'), fullPage: true });

  etape('Ajout d’une photo : la bibliothèque d’images marche dans le conteneur');
  await apres.goto(`${adresse}/bibliotheque/ajouter`);
  await apres.locator('input[name="type"][value="photo"]').check();
  await apres.getByLabel('Titre de travail').fill('Photo fictive');
  // Un aplat bleu, fabriqué par le code : aucune photo réelle.
  await apres.getByLabel('Choisir un fichier').setInputFiles({
    name: 'point.png',
    mimeType: 'image/png',
    buffer: Buffer.from(
      'iVBORw0KGgoAAAANSUhEUgAAAEAAAAAwCAIAAAAuKetIAAAACXBIWXMAAAPoAAAD6AG1e1JrAAAAf0lEQVRoge2SQQkAQRDDqicWzv8/kk5GGbYQAUlp+DxN6gYswPqK7ELeJXUDFmB9RXYh75K6AQuwviK7kHdJ3YAFWF+RXci7pG7AAqyvyC7kXVI3YAHWV2QX8i6pG7AA6yuyC3mX1A1YgPUV2YW8S+oGLMD6iuxC3iV1Ax4P+AFXxXzT1ohSAQAAAABJRU5ErkJggg==',
      'base64',
    ),
  });
  await apres.getByRole('button', { name: 'Ajouter la fiche' }).click();
  const photo = apres.getByRole('img', { name: 'Photo fictive' });
  await photo.waitFor();
  await photo.evaluate((i: HTMLImageElement) => i.decode());
  await apres.close();

  etape('Site public sans contenu, puis avec un export fictif');
  const s1 = await demarrer(`${NOM}-site-1`, SITE, 8080);
  const vide = await (await fetch(s1)).text();
  assert.match(vide, /en préparation/i);
  await capturer(navigateur, s1, '/', 'site-vide');
  const exportFictif = path.join(dossier, 'contenu');
  mkdirSync(exportFictif);
  execFileSync('cp', [path.join(RACINE, 'apps/site/essais/donnees/complet.json'), path.join(exportFictif, 'export-public.json')]);
  construire(SITE, '-f', 'docker/site.Dockerfile', '--build-context', `contenu=${exportFictif}`);
  const s2 = await demarrer(`${NOM}-site-2`, SITE, 8080);
  const reponse = await fetch(s2);
  assert.doesNotMatch(await reponse.text(), /en préparation/i);
  assert.match(reponse.headers.get('content-security-policy') ?? '', /frame-ancestors 'none'/);
  await capturer(navigateur, s2, '/', 'site-rempli');

  console.log(`Essai réussi. Captures : ${readdirSync(CAPTURES).filter((n) => n.includes('-service-')).length}`);
} catch (erreur) {
  for (const nom of conteneurs) spawnSync('docker', ['logs', '--tail', '40', nom], { stdio: 'inherit' });
  throw erreur;
} finally {
  await navigateur?.close();
  for (const nom of conteneurs) spawnSync('docker', ['rm', '-f', nom], { stdio: 'ignore' });
  for (const nom of volumes) spawnSync('docker', ['volume', 'rm', '-f', nom], { stdio: 'ignore' });
  rmSync(dossier, { recursive: true, force: true });
}
