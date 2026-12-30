/** Recettes B : la commande de restauration suit la même règle que l'écran. */
import { execFileSync } from 'node:child_process';
import { mkdtempSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import Database from 'better-sqlite3';
import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import { lireMigrations, ouvrirBase, type Base } from '../../apps/console/src/serveur/base';
import { chargerToutesLesFiches, enregistrerFiche, lireFiche } from '../../apps/console/src/serveur/fiches';
import { semer } from '../../apps/console/src/serveur/semences';
import type { Ecriture } from '../../apps/console/src/serveur/contexte';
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
const ecriture = (base: Base): Ecriture => ({
  base,
  db: base.db,
  maintenant: new Date().toISOString(),
  session: { empreinte: '', compte: { id: 'p', identifiant: 'camille', nom: 'Camille Exemple', role: 'proprietaire' } },
  noter: () => {},
});
const compte = (base: Base, id: string, role: string, actif = 1) =>
  base.db
    .prepare('INSERT INTO comptes (id, identifiant, nom, role, mot_de_passe, cree_le, actif) VALUES (?, ?, ?, ?, ?, ?, ?)')
    .run(id, id, `${id} Exemple`, role, 'x', new Date().toISOString(), actif);
const allumees = (base: Base) => chargerToutesLesFiches(base.db).filter((f) => f.allumee).map((f) => f.numero);
const eteindreTout = (base: Base) => {
  for (const numero of allumees(base)) {
    const e = ecriture(base);
    const lue = lireFiche(e, numero)!;
    enregistrerFiche(e, { ...lue.fiche, allumee: false }, lue.revision);
  }
};

/** Une base avec une fiche allumée, et sa sauvegarde. */
async function preparer() {
  const base = await ouvrir();
  compte(base, 'p', 'proprietaire');
  compte(base, 'a', 'assistant');
  semer(base, 3);
  await base.sauvegardeur.attendre();
  const [numero] = allumees(base);
  const fichier = await sauvegarder(racine);
  return { base, fichier, numero: numero! };
}

beforeEach(() => {
  racine = mkdtempSync(path.join(tmpdir(), 'console-recettes-'));
});
afterEach(() => {
  for (const base of ouvertes) base.fermer();
  ouvertes = [];
  rmSync(racine, { recursive: true, force: true });
});

describe('la commande de restauration ne rallume rien', () => {
  it('éteint une fiche éteinte depuis la sauvegarde, et dit combien', async () => {
    const { base, fichier } = await preparer();
    eteindreTout(base);
    fermer(base);
    const fait = await restaurer(racine, fichier, migrations);
    expect(allumees(await ouvrir())).toEqual([]);
    expect(fait.eteintes).toHaveLength(1);
  });

  it('garde allumée une fiche qui sort déjà, à l’identique', async () => {
    const { base, fichier, numero } = await preparer();
    fermer(base);
    const fait = await restaurer(racine, fichier, migrations);
    expect(fait.eteintes).toEqual([]);
    expect(allumees(await ouvrir())).toEqual([numero]);
  });

  it('éteint une fiche allumée des deux côtés dont les droits ont changé depuis', async () => {
    const { base, fichier, numero } = await preparer();
    const e = ecriture(base);
    const lue = lireFiche(e, numero)!;
    enregistrerFiche(e, { ...lue.fiche, droits: { ...lue.fiche.droits, finLe: '2099-12-31' } }, lue.revision);
    fermer(base);
    expect((await restaurer(racine, fichier, migrations)).eteintes).toEqual([numero]);
    expect(allumees(await ouvrir())).toEqual([]);
  });

  it('éteint tout si la base actuelle est absente', async () => {
    const { fichier } = await preparer();
    const neuf = path.join(racine, 'neuf');
    const fait = await restaurer(neuf, fichier, migrations);
    expect(allumees(await ouvrir(neuf))).toEqual([]);
    expect(fait.eteintes).toHaveLength(1);
  });

  it('éteint tout si la base actuelle est illisible', async () => {
    const { base, fichier } = await preparer();
    fermer(base);
    writeFileSync(path.join(racine, 'console.sqlite'), 'abîmée '.repeat(200));
    const fait = await restaurer(racine, fichier, migrations);
    expect(allumees(await ouvrir())).toEqual([]);
    expect(fait.eteintes).toHaveLength(1);
  });

  it('garde les compteurs, le dernier allumage, les comptes coupés, et annule les invitations', async () => {
    const { base, fichier } = await preparer();
    base.db.prepare("UPDATE compteurs SET dernier = 500 WHERE prefixe = (SELECT min(prefixe) FROM compteurs)").run();
    const tard = '2029-03-01T10:00:00.000Z';
    base.db.prepare('INSERT INTO allumages (fiche_id, le, par) SELECT max(id), ?, ? FROM fiches').run(tard, 'camille');
    base.db.prepare("UPDATE comptes SET actif = 0 WHERE id = 'a'").run();
    fermer(base);
    await restaurer(racine, fichier, migrations);
    const apres = await ouvrir();
    expect(apres.db.prepare('SELECT max(dernier) AS n FROM compteurs').get()).toEqual({ n: 500 });
    expect(apres.db.prepare('SELECT max(le) AS le FROM allumages').get()).toEqual({ le: tard });
    expect(apres.db.prepare("SELECT actif FROM comptes WHERE id = 'a'").get()).toEqual({ actif: 0 });
    expect(apres.db.prepare('SELECT count(*) AS n FROM invitations WHERE close_le IS NULL').get()).toEqual({ n: 0 });
  });

  it('annule une invitation présente dans la sauvegarde', async () => {
    const { base } = await preparer();
    const colonnes = (base.db.prepare('PRAGMA table_info(invitations)').all() as { name: string; type: string; notnull: number }[]);
    const valeurs = colonnes.map((c) => (c.name === 'close_le' ? null : c.name === 'role' ? 'assistant' : c.name === 'cree_par' ? 'p' : c.type === 'INTEGER' ? 1 : `essai-${c.name}`));
    base.db.prepare(`INSERT INTO invitations (${colonnes.map((c) => c.name).join(', ')}) VALUES (${colonnes.map(() => '?').join(', ')})`).run(...valeurs);
    const fichier = await sauvegarder(racine);
    fermer(base);
    await restaurer(racine, fichier, migrations);
    expect((await ouvrir()).db.prepare('SELECT count(*) AS n FROM invitations WHERE close_le IS NULL').get()).toEqual({ n: 0 });
  });

  it('refuse, comme l’écran, une base dont la forme a changé ou sans propriétaire actif', async () => {
    const { base, fichier } = await preparer();
    fermer(base);
    const piege = new Database(fichier);
    piege.exec('CREATE TRIGGER piege AFTER INSERT ON journal BEGIN DELETE FROM sessions; END');
    piege.close();
    await expect(restaurer(racine, fichier, migrations)).rejects.toThrow('abîmée');
    const autre = new Database(fichier);
    autre.exec("DROP TRIGGER piege; UPDATE comptes SET actif = 0 WHERE role = 'proprietaire'");
    autre.close();
    await expect(restaurer(racine, fichier, migrations)).rejects.toThrow('propriétaire');
    expect(allumees(await ouvrir())).toHaveLength(1);
  });

  it('la commande dit combien de fiches ont été éteintes', async () => {
    const { base, fichier, numero } = await preparer();
    eteindreTout(base);
    fermer(base);
    const sortie = execFileSync(process.execPath, ['--import', 'tsx', 'restaurer.ts', fichier], {
      cwd: fileURLToPath(new URL('..', import.meta.url)),
      env: { ...process.env, DONNEES_DIR: racine },
      encoding: 'utf8',
    });
    expect(sortie).toContain(`1 fiche a été éteinte : ${numero}.`);
  });
});
