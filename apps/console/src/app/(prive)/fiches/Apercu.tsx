import type { ElementPublic } from '@console/noyau';
import type { ReactNode } from 'react';
import s from './fiches.module.css';
import { PUBLICS_ECRITS, jourEcrit } from './textes';

/** Exactement ce qui sortirait. */
export function Apercu({ element, type }: { element: ElementPublic; type: string }) {
  const lignes: [string, string | null][] = [
    ['Numéro', element.numero],
    ['Type', type],
    ['Titre public', element.titre],
    ['Date', element.date && jourEcrit(element.date)],
    ['Lien', element.lien],
    ['Auteur', element.auteur],
    ['Publics', element.publics.map((p) => PUBLICS_ECRITS[p]).join(', ')],
    ['Supports', element.supports.join(', ')],
  ];
  return (
    <div className={s.apercu}>
      <dl className={s.details}>
        {lignes
          .filter(([, valeur]) => valeur)
          .map(([nom, valeur]) => (
            <div key={nom} className={s.contents}>
              <dt>{nom}</dt>
              <dd>{valeur}</dd>
            </div>
          ))}
        <dt>Texte</dt>
        <dd>{element.texte}</dd>
      </dl>
      {lignes.some(([, valeur]) => !valeur) && (
        <p className={s.doux}>Ne sortent pas, car vides : {lignes.filter(([, v]) => !v).map(([n]) => n.toLowerCase()).join(', ')}.</p>
      )}
    </div>
  );
}

/** Le contenu d'une boîte « oui », qui défile au clavier. */
export function Defilant({ children }: { children: ReactNode }) {
  return (
    <div className={s.defile} tabIndex={0} role="region" aria-label="À relire avant de confirmer">
      {children}
    </div>
  );
}

export function CeQuEteindreNeRetirePas() {
  return (
    <>
      <p>
        <strong>Ce qu’éteindre ne retire pas :</strong>
      </p>
      <ul>
        <li>les reprises par la presse ;</li>
        <li>la mémoire des moteurs de recherche ;</li>
        <li>les archives du web ;</li>
        <li>ce qu’ont appris les assistants d’IA ;</li>
        <li>les captures d’écran.</li>
      </ul>
    </>
  );
}
