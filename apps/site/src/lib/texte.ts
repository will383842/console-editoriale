export function lienSur(lien: string | null | undefined): string | null {
  return lien && /^https?:\/\//i.test(lien) ? lien : null;
}

export function paragraphes(texte: string): string[] {
  return texte.split(/\n+/).map((p) => p.trim()).filter(Boolean);
}

/** Début d'un texte. Toujours plus court que le texte entier, même quand il est bref. */
export function extrait(texte: string, maximum = 200): string {
  const plat = texte.replace(/\s+/g, ' ').trim();
  const limite = Math.min(maximum, Math.ceil(plat.length * 0.6));
  const coupe = plat.slice(0, limite);
  const espace = coupe.lastIndexOf(' ');
  // On coupe entre deux mots, sauf si cela enlève plus de la moitié.
  return (espace > limite / 2 ? coupe.slice(0, espace) : coupe).replace(/[\s,;:.]+$/, '') + '…';
}

const format = new Intl.DateTimeFormat('fr-FR', { dateStyle: 'long', timeZone: 'UTC' });
export function dateLisible(jour: string): string {
  return format.format(new Date(`${jour}T00:00:00Z`)).replace(/^1 /, '1er ');
}

/** JSON sans « < » : sûr à placer dans une balise script de données. */
export function jsonSur(valeur: unknown): string {
  return JSON.stringify(valeur).replace(/</g, '\\u003c');
}
