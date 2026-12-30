import type { ReactNode } from 'react';
import { Icone, type NomIcone } from './Icone';
import s from './composants.module.css';

/** Le titre d'un bloc, avec son icône. */
export function TitreBloc({ icone, id, children }: { icone: NomIcone; id?: string; children: ReactNode }) {
  return (
    <div className={s.titreBloc}>
      <span>
        <Icone nom={icone} taille={22} />
      </span>
      <h2 id={id}>{children}</h2>
    </div>
  );
}
