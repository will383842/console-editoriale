/** Sur une vraie base temporaire, avec les comptes et fiches fictifs. */
import { execFile } from 'node:child_process';
import { mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import { lireMigrations, ouvrirBase, type Base } from '../../apps/console/src/serveur/base';
import { verifierMotDePasse } from '../../apps/console/src/serveur/mots-de-passe';
import { listerSauvegardes } from '../../apps/console/src/serveur/sauvegarde';
import { semer } from '../../apps/console/src/serveur/semences';
import { creerSession, lireSession } from '../../apps/console/src/serveur/sessions';
import { changerMotDePasseSurLeServeur, obstaclesMiseEnLigne } from '../outils/comptes';
import { restaurer } from '../outils/restauration';
import { sauvegarder } from '../outils/sauvegarde';

const migrations = lireMigrations(fileURLToPath(new URL('../../apps/console/migrations', import.meta.url)));
let racine: string;
let ouvertes: Base[] = [];

async function ouvrir(dossier = racine) {
  const base = await ouvrirBase({ dossier, migrations });
  ouvertes.push(base);
  return base;
}
function fermer(base: Base) {
  base.fermer();
  ouvertes = ouvertes.filter((b) => b !== base);
}
function creerCompte(base: Base) {
  base.db
    .prepare('INSERT INTO comptes (id, identifiant, nom, role, mot_de_passe, cree_le) VALUES (?, ?, ?, ?, ?, ?)')
    .run('c1', 'camille', 'Camille Exemple', 'proprietaire', 'x', new Date().toISOString());
}
const compterFiches = (base: Base) => (base.db.prepare('SELECT count(*) AS n FROM fiches').get() as { n: number }).n;

beforeEach(() => {
  racine = mkdtempSync(path.join(tmpdir(), 'console-outils-'));
});
afterEach(() => {
  for (const base of ouvertes) base.fermer();
  ouvertes = [];
  rmSync(racine, { recursive: true, force: true });
});

describe('sauvegarde et restauration', () => {
  async function preparer() {
    const base = await ouvrir();
    creerCompte(base);
    semer(base, 3);
    await base.sauvegardeur.attendre();
    const fichier = await sauvegarder(racine);
    return { base, fichier };
  }

  it('retrouve les fiches dans un dossier neuf, sans les anciennes sessions', async () => {
    const { base } = await preparer();
    const jeton = creerSession(base.db, 'c1');
    const fichier = await sauvegarder(racine);
    const neuf = path.join(racine, 'neuf');
    await restaurer(neuf, fichier, migrations);
    const restauree = await ouvrir(neuf);
    expect(compterFiches(restauree)).toBe(3);
    expect(lireSession(restauree.db, jeton)).toBeNull();
    expect(restauree.db.prepare("SELECT count(*) AS n FROM journal WHERE action = 'base.restauration'").get()).toEqual({ n: 1 });
  });

  it('garde l’état actuel avant de remplacer', async () => {
    const { base, fichier } = await preparer();
    base.db.prepare("INSERT INTO reglages (cle, valeur) VALUES ('essai', 'apres')").run();
    fermer(base);
    const { avant } = await restaurer(racine, fichier, migrations);
    const restauree = await ouvrir();
    expect(restauree.db.prepare("SELECT 1 FROM reglages WHERE cle = 'essai'").get()).toBeUndefined();
    const gardee = path.join(racine, 'gardee');
    await restaurer(gardee, avant!, migrations);
    expect((await ouvrir(gardee)).db.prepare("SELECT valeur FROM reglages WHERE cle = 'essai'").get()).toEqual({ valeur: 'apres' });
  });

  it('refuse si la console est allumée', async () => {
    const { base, fichier } = await preparer();
    await expect(restaurer(racine, fichier, migrations)).rejects.toThrow('La console est allumée');
    expect(compterFiches(base)).toBe(3);
  });

  it('refuse un fichier abîmé ou d’une version plus récente, sans rien toucher', async () => {
    const { base, fichier } = await preparer();
    fermer(base);
    const faux = path.join(racine, 'faux.sqlite');
    writeFileSync(faux, 'ceci n’est pas une base');
    await expect(restaurer(racine, faux, migrations)).rejects.toThrow('abîmée');
    await expect(restaurer(racine, fichier, [])).rejects.toThrow('plus récente');
    expect(compterFiches(await ouvrir())).toBe(3);
  });

  it('répare une base devenue illisible, en la mettant de côté', async () => {
    const { base, fichier } = await preparer();
    fermer(base);
    writeFileSync(path.join(racine, 'console.sqlite'), 'abîmée '.repeat(200));
    const { avant } = await restaurer(racine, fichier, migrations);
    expect(readFileSync(avant!, 'utf8')).toContain('abîmée');
    expect(compterFiches(await ouvrir())).toBe(3);
  });

  it('ne perd pas la sauvegarde choisie quand le maximum est atteint', async () => {
    const { base, fichier } = await preparer();
    fermer(base);
    for (let i = 0; i < 52; i++) {
      writeFileSync(path.join(racine, 'sauvegardes', `sauvegarde-2999-01-01T00-00-00-${String(i).padStart(3, '0')}Z.sqlite`), '');
    }
    await restaurer(racine, fichier, migrations);
    expect(listerSauvegardes(racine).length).toBeLessThanOrEqual(50);
    expect(compterFiches(await ouvrir())).toBe(3);
  });
});

describe('mot de passe perdu', () => {
  const lire = (base: Base) =>
    base.db.prepare("SELECT mot_de_passe AS m, totp_secret AS t FROM comptes WHERE id = 'c1'").get() as { m: string; t: string | null };

  it('change le mot de passe, ferme les sessions et l’écrit dans l’historique', async () => {
    const base = await ouvrir();
    creerCompte(base);
    base.db.prepare("UPDATE comptes SET totp_secret = 'ABC' WHERE id = 'c1'").run();
    const jeton = creerSession(base.db, 'c1');
    await changerMotDePasseSurLeServeur(base.db, { identifiant: 'Camille', motDePasse: 'une phrase inventée' });
    expect(await verifierMotDePasse('une phrase inventée', lire(base).m)).toBe(true);
    expect(lire(base).t).toBe('ABC');
    expect(lireSession(base.db, jeton)).toBeNull();
    expect(base.db.prepare("SELECT count(*) AS n FROM journal WHERE action = 'compte.mot_de_passe_local'").get()).toEqual({ n: 1 });
    await changerMotDePasseSurLeServeur(base.db, { identifiant: 'camille', motDePasse: 'une autre phrase', retirerDoubleFacteur: true });
    expect(lire(base).t).toBeNull();
  });

  it('refuse un mot de passe trop court ou un compte inconnu', async () => {
    const base = await ouvrir();
    creerCompte(base);
    await expect(changerMotDePasseSurLeServeur(base.db, { identifiant: 'camille', motDePasse: 'court' })).rejects.toThrow('12');
    await expect(changerMotDePasseSurLeServeur(base.db, { identifiant: 'personne', motDePasse: 'une phrase inventée' })).rejects.toThrow('camille');
    expect(lire(base).m).toBe('x');
  });

  it('se lance en ligne de commande, le mot de passe lu sur l’entrée', async () => {
    const base = await ouvrir();
    creerCompte(base);
    fermer(base);
    const scripts = fileURLToPath(new URL('..', import.meta.url));
    await new Promise<void>((resoudre, rejeter) => {
      const enfant = execFile(
        process.execPath,
        ['--import', 'tsx', 'mot-de-passe.ts', 'camille'],
        { cwd: scripts, env: { ...process.env, DONNEES_DIR: racine } },
        (erreur) => (erreur ? rejeter(erreur) : resoudre()),
      );
      enfant.stdin!.end('une phrase tapée ailleurs\n');
    });
    expect(await verifierMotDePasse('une phrase tapée ailleurs', lire(await ouvrir()).m)).toBe(true);
  });
});

describe('mise en ligne', () => {
  it('exige HTTPS, un compte, et le double facteur pour chaque compte actif', async () => {
    const base = await ouvrir();
    expect(obstaclesMiseEnLigne(base.db, 'https://console.exemple.test')).toHaveLength(1);
    creerCompte(base);
    expect(obstaclesMiseEnLigne(base.db, 'https://console.exemple.test')).toEqual([expect.stringContaining('camille')]);
    base.db.prepare("UPDATE comptes SET totp_secret = 'ABC' WHERE id = 'c1'").run();
    expect(obstaclesMiseEnLigne(base.db, 'http://console.exemple.test')).toHaveLength(1);
    expect(obstaclesMiseEnLigne(base.db, 'https://console.exemple.test')).toEqual([]);
  });
});
