import path from 'node:path';

/** Dossier des données. Le script de démarrage le rend absolu. */
export function dossierDonnees(env: NodeJS.ProcessEnv = process.env): string {
  if (env.DONNEES_DIR) return path.resolve(/*turbopackIgnore: true*/ env.DONNEES_DIR);
  const dossier = path.resolve(/*turbopackIgnore: true*/ 'donnees');
  // La construction efface .next : des données placées là seraient perdues.
  if (dossier.split(path.sep).includes('.next')) {
    throw new Error('Définissez DONNEES_DIR avant de démarrer la console.');
  }
  return dossier;
}

export function dossierMigrations(env: NodeJS.ProcessEnv = process.env): string {
  return path.resolve(/*turbopackIgnore: true*/ env.MIGRATIONS_DIR ?? 'migrations');
}
