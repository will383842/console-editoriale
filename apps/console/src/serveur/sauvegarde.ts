import { mkdirSync, readdirSync, renameSync, rmSync, statSync } from 'node:fs';
import path from 'node:path';
import type { Sql } from './base';

export const INTERVALLE_MS = 60_000;
export const SAUVEGARDES_GARDEES = 50;
const MODELE = /^sauvegarde-[\dTZ-]+\.sqlite$/;

export const dossierSauvegardes = (dossier: string) => path.join(dossier, 'sauvegardes');

/** Les sauvegardes, de la plus ancienne à la plus récente. */
export function listerSauvegardes(dossier: string): { nom: string; chemin: string; faiteLe: string }[] {
  const racine = dossierSauvegardes(dossier);
  let noms: string[];
  try {
    noms = readdirSync(racine);
  } catch {
    return [];
  }
  return noms
    .filter((nom) => MODELE.test(nom))
    .sort()
    .map((nom) => ({
      nom,
      chemin: path.join(racine, nom),
      faiteLe: statSync(path.join(racine, nom)).mtime.toISOString(),
    }));
}

/** Sauvegarde par l'API de SQLite, puis ne garde que les plus récentes. */
export async function sauvegarderMaintenant(db: Sql, dossier: string): Promise<string> {
  const racine = dossierSauvegardes(dossier);
  mkdirSync(racine, { recursive: true, mode: 0o700 });
  // Le nom suit toujours celui de la dernière copie : si l'horloge recule, la nouvelle n'est pas prise pour la plus vieille.
  const nomDerniere = listerSauvegardes(dossier).at(-1)?.nom ?? '';
  const derniere = Date.parse(nomDerniere.replace(/^sauvegarde-(.{10}T..)-(..)-(..)-(\d{3}Z)\.sqlite$/, '$1:$2:$3.$4'));
  const horodatage = new Date(Math.max(Date.now(), (derniere || 0) + 1)).toISOString().replace(/[:.]/g, '-');
  const final = path.join(racine, `sauvegarde-${horodatage}.sqlite`);
  const provisoire = `${final}.partiel`;
  try {
    await db.backup(provisoire);
    renameSync(provisoire, final);
  } finally {
    rmSync(provisoire, { force: true });
  }
  const toutes = listerSauvegardes(dossier);
  for (const vieille of toutes.slice(0, Math.max(0, toutes.length - SAUVEGARDES_GARDEES))) {
    rmSync(vieille.chemin, { force: true });
  }
  // Restes d'un arrêt brutal. Une copie en cours est plus récente.
  for (const nom of readdirSync(racine).filter((n) => /\.partiel(-journal|-wal|-shm)?$/.test(n))) {
    const chemin = path.join(racine, nom);
    const age = Date.now() - (statSync(chemin, { throwIfNoEntry: false })?.mtimeMs ?? Infinity);
    if (age > 3_600_000) rmSync(chemin, { force: true });
  }
  return final;
}

/** Au plus une sauvegarde par minute. Le dernier changement n'est jamais oublié. */
export class Sauvegardeur {
  private minuteur: ReturnType<typeof setTimeout> | null = null;
  private derniere = -Infinity;
  private enCours: Promise<void> | null = null;
  private aRefaire = false;

  constructor(
    private readonly db: Sql,
    private readonly dossier: string,
  ) {
    const recente = listerSauvegardes(dossier).at(-1);
    if (recente) this.derniere = Date.parse(recente.faiteLe);
  }

  declencher(): void {
    if (this.enCours) {
      this.aRefaire = true;
      return;
    }
    if (this.minuteur) return;
    const attente = this.derniere + INTERVALLE_MS - Date.now();
    if (attente <= 0) this.lancer();
    else {
      this.minuteur = setTimeout(() => this.lancer(), Math.min(attente, INTERVALLE_MS));
    }
  }

  /** Attend la sauvegarde en cours, s'il y en a une. */
  async attendre(): Promise<void> {
    await this.enCours;
  }

  arreter(): void {
    if (this.minuteur) clearTimeout(this.minuteur);
    this.minuteur = null;
  }

  private lancer(): void {
    this.minuteur = null;
    this.derniere = Date.now();
    this.enCours = sauvegarderMaintenant(this.db, this.dossier)
      .then(
        () => undefined,
        (erreur: unknown) => {
          console.error('La sauvegarde a échoué.', erreur);
          this.aRefaire = true;
        },
      )
      .finally(() => {
        this.enCours = null;
        if (this.aRefaire && this.db.open) {
          this.aRefaire = false;
          this.declencher();
        }
      });
  }
}
