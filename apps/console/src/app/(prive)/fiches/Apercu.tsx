import type { ElementPublic } from '@console/noyau';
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
        {lignes.map(([nom, valeur]) => (
          <div key={nom} className={s.contents}>
            <dt>{nom}</dt>
            <dd>{valeur || 'Rien'}</dd>
          </div>
        ))}
        <dt>Texte</dt>
        <dd>{element.texte}</dd>
      </dl>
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
