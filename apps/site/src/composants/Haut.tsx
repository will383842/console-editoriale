import type { Page, Plan } from '../lib/plan.ts';
import type { Photo } from '../lib/photo.ts';
import type { Reglages } from '../lib/reglages.ts';
import { Entrees } from './Entrees.tsx';

/** Haut de l'accueil : le nom, la phrase forte et la photo. Ce qui manque ne prend pas de place. */
export function Haut({ page, plan, reglages, photo }: { page: Page; plan: Plan; reglages: Reglages; photo: Photo | null }) {
  const { vedette } = page;
  const classes = ['haut', photo && 'avec-photo', page.blocs.length === 0 && 'seul'].filter(Boolean).join(' ');
  return (
    <div className={classes}>
      <div className="colonne">
        <div className="haut-texte">
          {/* Sans nom, le titre reste pour les lecteurs d'écran, mais rien ne s'affiche. */}
          <h1 className={reglages.nom ? 'titre-accueil' : 'cache'}>{reglages.nom ?? page.titre}</h1>
          {vedette && (
            <div className="vedette">
              <h2 className="etiquette">Conviction</h2>
              <p className="phrase">{vedette.phrase}</p>
              <a className="suite fleche" href={vedette.suite.chemin}>{vedette.suite.titre}</a>
            </div>
          )}
          <Entrees page={page} plan={plan} />
        </div>
        {photo && (
          // next/image a besoin d'un serveur ou de JavaScript : le site n'a ni l'un ni l'autre.
          // eslint-disable-next-line @next/next/no-img-element
          <img className="photo" src={`/${photo.fichier}`} alt={photo.description} width={800} height={1000} fetchPriority="high" />
        )}
      </div>
    </div>
  );
}
