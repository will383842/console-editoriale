// La photo de l'accueil : un fichier de votre machine, copié dans le site. Jamais une adresse d'un autre site.
import { readFileSync } from 'node:fs';
import { extname, resolve } from 'node:path';

export interface Photo {
  source: string;
  /** Nom dans le site construit. */
  fichier: string;
  description: string;
}

const POIDS_MAXIMUM = 1_000_000;
const debute = (octets: Buffer, signature: number[]) => signature.every((o, i) => octets[i] === o);
const FORMATS: Record<string, [sortie: string, verifier: (o: Buffer) => boolean]> = {
  '.jpg': ['jpg', (o) => debute(o, [0xff, 0xd8, 0xff])],
  '.jpeg': ['jpg', (o) => debute(o, [0xff, 0xd8, 0xff])],
  '.png': ['png', (o) => debute(o, [0x89, 0x50, 0x4e, 0x47])],
  '.webp': ['webp', (o) => o.toString('latin1', 0, 4) === 'RIFF' && o.toString('latin1', 8, 12) === 'WEBP'],
  '.avif': ['avif', (o) => o.toString('latin1', 4, 12) === 'ftypavif'],
};

/** Sans réglage : null, rien ne s'affiche. Réglage faux : la construction s'arrête. */
export function lirePhoto(env: Record<string, string | undefined>, nom: string | null): Photo | null {
  const chemin = env.PHOTO_ACCUEIL?.trim();
  if (!chemin) return null;
  const refus = (raison: string) => new Error(`PHOTO_ACCUEIL : ${raison} (${chemin}). Construction arrêtée.`);
  const source = resolve(/* turbopackIgnore: true */ chemin);
  const format = FORMATS[extname(source).toLowerCase()];
  if (!format) throw refus('il faut un fichier jpg, png, webp ou avif');
  let octets: Buffer;
  try {
    octets = readFileSync(source);
  } catch {
    throw refus('fichier absent ou illisible');
  }
  if (!format[1](octets)) throw refus('le contenu n’est pas l’image annoncée');
  if (octets.length > POIDS_MAXIMUM) throw refus('image trop lourde, 1 Mo au plus');
  return { source, fichier: `photo-accueil.${format[0]}`, description: env.PHOTO_ALT?.trim() || (nom ?? '') };
}
