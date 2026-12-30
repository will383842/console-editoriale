import { mkdtempSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import path from 'node:path';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { lireMigrations, ouvrirBase } from '../src/serveur/base';
import { creerFiche } from '../src/serveur/fiches';
import { listerSauvegardes, sauvegarderMaintenant, SAUVEGARDES_GARDEES, Sauvegardeur } from '../src/serveur/sauvegarde';
import { semer } from '../src/serveur/semences';
import { monde, type Monde } from './outils';

let dossier: string;
beforeEach(() => {
  dossier = mkdtempSync(path.join(tmpdir(), 'console-'));
});
afterEach(() => {
  vi.useRealTimers();
  rmSync(dossier, { recursive: true, force: true });
});

describe('migrations', () => {
  const suivante = lireMigrations().length + 1;
  it('créent le schéma, en WAL avec clés étrangères, et ne rejouent rien', async () => {
    const base = await ouvrirBase({ dossier });
    expect(base.db.pragma('journal_mode', { simple: true })).toBe('wal');
    expect(base.db.pragma('foreign_keys', { simple: true })).toBe(1);
    const tables = base.db.prepare("SELECT name FROM sqlite_master WHERE type = 'table'").all() as { name: string }[];
    expect(tables.map((t) => t.name)).toEqual(
      expect.arrayContaining(['comptes', 'sessions', 'codes_secours', 'essais_connexion', 'types', 'compteurs', 'fiches', 'versions', 'dependances', 'reponses_requises', 'personnes', 'etiquettes', 'publics', 'supports', 'usages', 'journal', 'allumages', 'reglages', 'recherche']),
    );
    base.fermer();
    const encore = await ouvrirBase({ dossier });
    expect(encore.db.prepare('SELECT count(*) AS n FROM schema_migrations').get()).toEqual({ n: lireMigrations().length });
    encore.fermer();
  });

  it('sont toutes annulées si une échoue, après une sauvegarde', async () => {
    (await ouvrirBase({ dossier })).fermer();
    const suite = [
      ...lireMigrations(),
      { numero: suivante, nom: 'a.sql', sql: 'CREATE TABLE ajout (x)' },
      { numero: suivante + 1, nom: 'b.sql', sql: 'CREATE TABLE casse (' },
    ];
    await expect(ouvrirBase({ dossier, migrations: suite })).rejects.toThrow();
    expect(listerSauvegardes(dossier)).toHaveLength(1);
    const base = await ouvrirBase({ dossier });
    expect(base.db.prepare("SELECT 1 FROM sqlite_master WHERE name = 'ajout'").get()).toBeUndefined();
    base.fermer();
  });

  it('refusent une base plus récente que le programme', async () => {
    const suite = [...lireMigrations(), { numero: suivante, nom: 'a.sql', sql: 'CREATE TABLE ajout (x)' }];
    (await ouvrirBase({ dossier, migrations: suite })).fermer();
    await expect(ouvrirBase({ dossier })).rejects.toThrow('plus récente');
  });
});

describe('sauvegarde', () => {
  let m: Monde;
  beforeEach(async () => {
    m = await monde();
    await m.base.sauvegardeur.attendre();
  });
  afterEach(() => m.detruire());

  it('suit un changement et contient la fiche', async () => {
    const neuf = new Sauvegardeur(m.base.db, dossier);
    m.faire('proprietaire', (e) => creerFiche(e, { type: 'photo', titre: 'Photo fictive' }));
    neuf.declencher();
    await neuf.attendre();
    const [sauvegarde] = listerSauvegardes(dossier);
    const { default: Database } = await import('better-sqlite3');
    const copie = new Database(sauvegarde!.chemin, { readonly: true });
    expect(copie.prepare('SELECT numero FROM fiches').get()).toEqual({ numero: 'PHO-0001' });
    copie.close();
  });

  it('au plus une par minute, et le dernier changement est repris à la fin de la minute', async () => {
    vi.useFakeTimers({ toFake: ['Date', 'setTimeout', 'clearTimeout'] });
    const s = new Sauvegardeur(m.base.db, dossier);
    s.declencher();
    await s.attendre();
    expect(listerSauvegardes(dossier)).toHaveLength(1);
    s.declencher();
    s.declencher();
    await s.attendre();
    vi.advanceTimersByTime(59_000);
    expect(listerSauvegardes(dossier)).toHaveLength(1);
    vi.advanceTimersByTime(1_000);
    await s.attendre();
    expect(listerSauvegardes(dossier)).toHaveLength(2);
  });

  it(`n'en garde que ${SAUVEGARDES_GARDEES}`, async () => {
    for (let i = 0; i < SAUVEGARDES_GARDEES + 3; i++) {
      await sauvegarderMaintenant(m.base.db, dossier);
      await new Promise((r) => setTimeout(r, 2));
    }
    expect(listerSauvegardes(dossier)).toHaveLength(SAUVEGARDES_GARDEES);
  });
});

describe('semer', () => {
  it('remplit une base vide, puis refuse', async () => {
    const base = await ouvrirBase({ dossier });
    semer(base, 24);
    expect(base.db.prepare('SELECT count(*) AS n FROM fiches').get()).toEqual({ n: 24 });
    expect(() => semer(base, 24)).toThrow('déjà des fiches');
    base.fermer();
  });
});
