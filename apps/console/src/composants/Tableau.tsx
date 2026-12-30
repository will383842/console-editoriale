import type { ReactNode } from 'react';
import s from './composants.module.css';

export function Tableau<T>({
  titre,
  colonnes,
  lignes,
  cle,
}: {
  titre: string;
  colonnes: { titre: string; rendu: (ligne: T) => ReactNode }[];
  lignes: T[];
  cle: (ligne: T) => string;
}) {
  return (
    // La zone défile au clavier quand le tableau est plus large que l'écran.
    <div className={s.defilement} role="region" aria-label={titre} tabIndex={0}>
      <table className={s.tableau}>
        <caption>{titre}</caption>
        <thead>
          <tr>
            {colonnes.map((c) => (
              <th key={c.titre} scope="col">
                {c.titre}
              </th>
            ))}
          </tr>
        </thead>
        <tbody>
          {lignes.map((ligne) => (
            <tr key={cle(ligne)}>
              {colonnes.map((c) => (
                <td key={c.titre}>{c.rendu(ligne)}</td>
              ))}
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}
