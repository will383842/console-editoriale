/**
 * Tout ce qui entre est réencodé : orientation appliquée, taille réduite, aucune
 * information cachée gardée. L'original n'est jamais conservé.
 */
import { createHash } from 'node:crypto';
import { LIMITES } from '@console/donnees';
import sharp from 'sharp';
import { SaisieInvalide } from './erreurs';
import { FORMAT_REFUSE, reconnaitre } from './formats';
import type { ImageTraitee } from './images';

export const GRAND_COTE = 2000;
export const COTE_VIGNETTE = 480;
const QUALITE = 82;
const EN_MEME_TEMPS = 2;

export const IMAGE_ABIMEE = 'Cette image est abîmée ou illisible.';
export const IMAGE_VIDE = 'Ce fichier est vide.';
export const IMAGE_LOURDE = 'Cette image est trop grosse : 12 Mo au plus.';
export const IMAGE_GRANDE = 'Cette image a trop de points : 50 millions au plus.';

export { FORMAT_REFUSE };

const refus = (message: string) => new SaisieInvalide(message, { image: message });

let enCours = 0;
const attente: (() => void)[] = [];

/** Deux traitements d'image en même temps au plus : les autres attendent leur tour. */
export async function aSonTour<T>(travail: () => Promise<T>): Promise<T> {
  while (enCours >= EN_MEME_TEMPS) await new Promise<void>((suite) => attente.push(suite));
  enCours += 1;
  try {
    return await travail();
  } finally {
    enCours -= 1;
    attente.shift()?.();
  }
}

export async function traiterImage(octets: Uint8Array): Promise<ImageTraitee> {
  if (octets.byteLength === 0) throw refus(IMAGE_VIDE);
  if (octets.byteLength > LIMITES.image) throw refus(IMAGE_LOURDE);
  if (!reconnaitre(octets)) throw refus(FORMAT_REFUSE);
  return aSonTour(async () => {
    const lecture = { limitInputPixels: LIMITES.pixels, failOn: 'truncated' as const };
    try {
      // Les dimensions se lisent dans l'en-tête, sans rien décoder.
      const { width, height, pageHeight } = await sharp(octets, { limitInputPixels: false }).metadata();
      if (width * (pageHeight ?? height) > LIMITES.pixels) throw refus(IMAGE_GRANDE);
      // Une animation ne donne que sa première image. sharp ne recopie aucune information cachée.
      const { data, info } = await sharp(octets, lecture)
        .autoOrient()
        .resize({ width: GRAND_COTE, height: GRAND_COTE, fit: 'inside', withoutEnlargement: true })
        .webp({ quality: QUALITE })
        .timeout({ seconds: 30 })
        .toBuffer({ resolveWithObject: true });
      const vignette = await sharp(data)
        .resize({ width: COTE_VIGNETTE, height: COTE_VIGNETTE, fit: 'inside', withoutEnlargement: true })
        .webp({ quality: QUALITE })
        .toBuffer();
      return {
        empreinte: createHash('sha256').update(data).digest('hex'),
        octets: data,
        vignette,
        largeur: info.width,
        hauteur: info.height,
      };
    } catch (erreur) {
      if (erreur instanceof SaisieInvalide) throw erreur;
      throw refus(IMAGE_ABIMEE);
    }
  });
}
