export interface Provenance {
  /** En-tête `Origin`. */
  origine: string | null;
  /** En-tête `Host`. */
  hote: string | null;
}

/**
 * Une écriture doit venir de la console elle-même. `ORIGINE_CONSOLE`
 * (ex. https://console.exemple.test) l'impose derrière un mandataire.
 */
export function origineAutorisee(
  { origine, hote }: Provenance,
  attendue: string | undefined = process.env.ORIGINE_CONSOLE,
): boolean {
  if (!origine) return false;
  let url: URL;
  try {
    url = new URL(origine);
  } catch {
    return false;
  }
  if (url.protocol !== 'http:' && url.protocol !== 'https:') return false;
  if (attendue) return url.origin === new URL(attendue).origin;
  return !!hote && url.host === hote.toLowerCase();
}
