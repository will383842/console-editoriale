import Link from 'next/link';
import type { ReactNode } from 'react';
import s from './suivi.module.css';

/** Numéro et titre d'une fiche : toute la ligne mène à elle. */
export function LienFiche({ numero, titre, children }: { numero: string; titre: string; children?: ReactNode }) {
  return (
    <Link className={s.lien} href={`/fiches/${encodeURIComponent(numero)}`}>
      <span>
        <span className={s.numero}>{numero}</span>
        <span className={s.nom}>{titre}</span>
      </span>
      {children}
    </Link>
  );
}
