import type { ReactNode } from 'react';
import s from './composants.module.css';

export function EtatVide({ titre, children, action }: { titre: string; children: ReactNode; action?: ReactNode }) {
  return (
    <section className={s.vide}>
      <h2>{titre}</h2>
      <p>{children}</p>
      {action}
    </section>
  );
}
