import type { ReactNode } from 'react';
import { Dessin, type NomDessin } from './Dessin';
import s from './composants.module.css';

/** Rien à montrer : un dessin, une phrase, un bouton. */
export function EtatVide({
  titre,
  children,
  action,
  dessin = 'lampe',
}: {
  titre: string;
  children: ReactNode;
  action?: ReactNode;
  dessin?: NomDessin;
}) {
  return (
    <section className={s.vide}>
      <Dessin nom={dessin} />
      <h2>{titre}</h2>
      <p>{children}</p>
      {action}
    </section>
  );
}
