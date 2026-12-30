// Les couleurs se règlent dans globals.css seulement. L'image de partage les relit ici.
import { readFileSync } from 'node:fs';
import { join } from 'node:path';

export function couleur(nom: 'accent' | 'fond' | 'texte'): string {
  const css = readFileSync(join(process.cwd(), 'src/app/globals.css'), 'utf8');
  const trouvee = new RegExp(`--${nom}:\\s*(#[0-9a-f]{6})\\s*;`, 'i').exec(css)?.[1];
  if (!trouvee) throw new Error(`globals.css : la couleur --${nom} doit s'écrire en #rrggbb.`);
  return trouvee;
}
