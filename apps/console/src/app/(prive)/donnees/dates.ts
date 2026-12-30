const complet = new Intl.DateTimeFormat('fr-FR', { dateStyle: 'long', timeStyle: 'short', timeZone: 'Europe/Paris' });

export const quand = (instant: string) => complet.format(new Date(instant));

export function taille(octets: number): string {
  const nombre = (v: number) => v.toLocaleString('fr-FR', { maximumFractionDigits: 1 });
  return octets < 1024 * 1024 ? `${nombre(Math.max(1, Math.round(octets / 1024)))} Ko` : `${nombre(octets / 1024 / 1024)} Mo`;
}

export const pluriel = (n: number, mot: string, mots = `${mot}s`) => `${n.toLocaleString('fr-FR')} ${n > 1 ? mots : mot}`;
