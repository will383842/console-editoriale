import type { ReactNode } from 'react';
import { Dessin, type NomDessin } from './Dessin';
import s from './gabarit.module.css';
import { Marque } from './Marque';

/** Les écrans hors de la console : connexion, premier démarrage, invitation, erreurs. */
export function Seuil({ dessin, titre, children }: { dessin: NomDessin; titre: string; children: ReactNode }) {
  return (
    <main className={s.seuil}>
      <Marque />
      <div className={s.porte}>
        <Dessin nom={dessin} />
        <div className="pile">
          <h1>{titre}</h1>
          {children}
        </div>
      </div>
    </main>
  );
}
