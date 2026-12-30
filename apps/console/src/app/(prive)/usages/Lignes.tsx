import Link from 'next/link';
import type { ReactNode } from 'react';
import { IconeType } from '@/composants/IconeType';
import s from './suivi.module.css';

/** Une fiche dans une liste : son type en image, son titre, son numéro discret. Toute la ligne mène à elle. */
export function LienFiche({
  numero, titre, type, children,
}: { numero: string; titre: string; type?: string; children?: ReactNode }) {
  return (
    <Link className={s.lien} href={`/fiches/${encodeURIComponent(numero)}`}>
      {type !== undefined && <IconeType type={type} taille="s" />}
      <span className={s.corps}>
        <span className={s.nom}>{titre}</span>{' '}
        <span className={s.suite}>
          {children}
          <span className={s.numero}>{numero}</span>
        </span>
      </span>
    </Link>
  );
}
