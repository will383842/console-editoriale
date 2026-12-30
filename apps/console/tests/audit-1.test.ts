/** Défauts trouvés par l'audit 1. Chaque essai échouait avant sa correction. */
import { mkdtempSync, readdirSync, rmSync, utimesSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import path from 'node:path';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { creerFiche, listerFiches } from '../src/serveur/fiches';
import { lireJournal } from '../src/serveur/journal';
import { dossierSauvegardes, listerSauvegardes, sauvegarderMaintenant, SAUVEGARDES_GARDEES, Sauvegardeur } from '../src/serveur/sauvegarde';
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
});
