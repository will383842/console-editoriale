/** Au démarrage : ouvrir la base et, sans compte, afficher le code de premier démarrage. */
export async function register() {
  if (process.env.NEXT_RUNTIME === 'nodejs') {
    const { base } = await import('./serveur/instance');
    const { preparerPremierDemarrage } = await import('./serveur/comptes');
    const { garderLesEnvois } = await import('./serveur/envois');
    garderLesEnvois(await base());
    const code = preparerPremierDemarrage((await base()).db);
    if (code) {
      console.log(
        `\n  Premier démarrage. Ouvrez /premier-demarrage et saisissez ce code :\n\n      ${code}\n`,
      );
    }
  }
}
