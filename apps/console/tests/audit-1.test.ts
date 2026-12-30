/** Défauts trouvés par l'audit 1. Chaque essai échouait avant sa correction. */
import { mkdtempSync, readdirSync, rmSync, utimesSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import path from 'node:path';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { creerFiche, listerFiches } from '../src/serveur/fiches';
import { lireJournal } from '../src/serveur/journal';
import { dossierSauvegardes, listerSauvegardes, sauvegarderMaintenant, SAUVEGARDES_GARDEES, Sauvegardeur } from '../src/serveur/sauvegarde';
import { listerSupports } from '../src/serveur/reglages';
import { listerUsages } from '../src/serveur/usages';
import { monde, type Monde } from './outils';

let m: Monde;
let dossier: string;
beforeEach(async () => {
  m = await monde();
  await m.base.sauvegardeur.attendre();
  dossier = mkdtempSync(path.join(tmpdir(), 'console-audit-'));
});
afterEach(async () => {
  vi.useRealTimers();
  vi.restoreAllMocks();
  await m.detruire();
  rmSync(dossier, { recursive: true, force: true });
});

describe('recherche', () => {
  it('trouve un mot collé avec des accents décomposés', () => {
    m.faire('proprietaire', (e) => creerFiche(e, { type: 'video', titre: 'Été à l’atelier' }));
    expect(listerFiches(m.lecture('proprietaire'), { recherche: 'été'.normalize('NFD') }).total).toBe(1);
  });

  it('porte sur le dernier texte, même si les versions arrivent en désordre', () => {
    const version = (numero: number, textePublic: string) => ({
      numero, textePublic, creeeLe: '2027-01-02T00:00:00.000Z', creeePar: 'camille', valideeLe: null, valideePar: null,
    });
    m.faire('proprietaire', (e) =>
      creerFiche(e, { type: 'video', titre: 'Atelier', versions: [version(2, 'nouveau'), version(1, 'ancien')] }));
    const total = (recherche: string) => listerFiches(m.lecture('proprietaire'), { recherche }).total;
    expect([total('nouveau'), total('ancien')]).toEqual([1, 0]);
  });
});

it('une page démesurée rend une liste vide, pas une erreur de base', () => {
  const l = m.lecture('proprietaire');
  expect(listerUsages(l, { page: 1e300 }).elements).toEqual([]);
  expect(lireJournal(l, { page: 1e300 }).elements).toEqual([]);
});

describe('sauvegarde', () => {
  it('recommence après un échec, sans attendre un autre changement', async () => {
    vi.useFakeTimers({ toFake: ['Date', 'setTimeout', 'clearTimeout'] });
    vi.spyOn(console, 'error').mockImplementation(() => {});
    vi.spyOn(m.base.db, 'backup').mockRejectedValueOnce(new Error('disque plein'));
    const s = new Sauvegardeur(m.base.db, dossier);
    s.declencher();
    await s.attendre();
    expect(listerSauvegardes(dossier)).toHaveLength(0);
    vi.advanceTimersByTime(60_000);
    await s.attendre();
    expect(listerSauvegardes(dossier)).toHaveLength(1);
  });

  it('garde la nouvelle copie quand l’horloge a reculé', async () => {
    vi.useFakeTimers({ toFake: ['Date'] });
    for (let i = 0; i < SAUVEGARDES_GARDEES; i++) {
      vi.setSystemTime(Date.parse('2027-06-01T00:00:00Z') + i * 60_000);
      await sauvegarderMaintenant(m.base.db, dossier);
    }
    vi.setSystemTime('2027-05-01T00:00:00Z');
    const premiere = await sauvegarderMaintenant(m.base.db, dossier);
    const seconde = await sauvegarderMaintenant(m.base.db, dossier);
    expect(listerSauvegardes(dossier).slice(-2).map((s) => s.chemin)).toEqual([premiere, seconde]);
  });

  it('retire les copies inachevées d’un arrêt brutal, pas celle d’un autre processus en cours', async () => {
    await sauvegarderMaintenant(m.base.db, dossier);
    const [vieille, recente] = ['2026-01-01', '2026-01-02'].map((j) =>
      path.join(dossierSauvegardes(dossier), `sauvegarde-${j}T00-00-00-000Z.sqlite.partiel`)) as [string, string];
    writeFileSync(vieille, 'x');
    writeFileSync(`${vieille}-journal`, 'x');
    writeFileSync(recente, 'x');
    for (const f of [vieille, `${vieille}-journal`]) utimesSync(f, 1, 1);
    await sauvegarderMaintenant(m.base.db, dossier);
    const restes = readdirSync(dossierSauvegardes(dossier)).filter((n) => n.includes('.partiel'));
    expect(restes).toEqual([path.basename(recente)]);
  });
});

it('ne propose pas à l’assistant un support qui ne sert qu’à une fiche cachée', () => {
  m.faire('proprietaire', (e) => {
    creerFiche(e, { type: 'video', titre: 'Cachée', niveau: 'plus_tard', supports: ['Revue discrète'] });
    creerFiche(e, { type: 'video', titre: 'Visible', supports: ['Affiche'] });
  });
  expect(listerSupports(m.lecture('proprietaire'))).toEqual(expect.arrayContaining(['Affiche', 'Revue discrète']));
  expect(listerSupports(m.lecture('assistant'))).toContain('Affiche');
  expect(listerSupports(m.lecture('assistant'))).not.toContain('Revue discrète');
});

it('écrit chaque geste jusqu’au disque', () => {
  expect(m.base.db.pragma('synchronous', { simple: true })).toBe(2);
});
