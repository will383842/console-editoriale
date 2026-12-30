/** Le cookie de session. En HTTPS, son nom commence par `__Host-` : aucun autre service du domaine ne peut le poser. */

/** HTTPS si l'adresse de la console le dit, ou si le mandataire l'annonce. */
export const enHttps = (
  protocoleAnnonce: string | null | undefined,
  origine: string | undefined = process.env.ORIGINE_CONSOLE,
): boolean => !!origine?.startsWith('https:') || protocoleAnnonce?.split(',')[0]!.trim() === 'https';

/** En HTTP, sur cet ordinateur, le navigateur refuserait le préfixe. */
export const nomDuCookie = (https: boolean): string => (https ? '__Host-session' : 'session');

/** Lit le jeton dans l'en-tête `Cookie`. En HTTPS, l'ancien nom n'est jamais accepté. */
export function lireJeton(entete: string | undefined, https: boolean): string | null {
  for (const morceau of (entete ?? '').split(';')) {
    const egal = morceau.indexOf('=');
    if (egal > 0 && morceau.slice(0, egal).trim() === nomDuCookie(https)) return morceau.slice(egal + 1).trim();
  }
  return null;
}
