/** Une image de fiche, et son bouton de téléchargement. Jamais d'optimiseur : la route vérifie la session. */
import { Icone } from '@/composants/Icone';
import c from '@/composants/composants.module.css';
import s from './fiches.module.css';
import type { ImageActuelle } from './ZoneImage';

export const adresseImage = (empreinte: string, vignette = false) =>
  `/images/${empreinte}${vignette ? '?taille=vignette' : ''}`;

export function ImageFiche({ image, telecharger, note }: { image: ImageActuelle; telecharger?: string; note?: string }) {
  return (
    <figure className={s.figure}>
      {/* eslint-disable-next-line @next/next/no-img-element */}
      <img className={s.image} src={adresseImage(image.empreinte)} alt={image.alt} width={image.largeur} height={image.hauteur} />
      {note && <figcaption>{note}</figcaption>}
      {telecharger && (
        <a
          className={`${c.bouton} ${c.secondaire}`}
          href={`/images/${image.empreinte}?telecharger`}
          download={`${telecharger}.webp`}
        >
          <Icone nom="telecharger" />
          Télécharger l’image
        </a>
      )}
    </figure>
  );
}
