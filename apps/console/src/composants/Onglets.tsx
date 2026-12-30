'use client';

import Link from 'next/link';
import { usePathname } from 'next/navigation';
import { Icone, type NomIcone } from './Icone';
import s from './onglets.module.css';

/** Les pages d'une même rubrique. La page en cours est soulignée et annoncée. */
export function Onglets({ nom, entrees }: { nom: string; entrees: { chemin: string; libelle: string; icone: NomIcone }[] }) {
  const ici = usePathname();
  return (
    <nav className={s.onglets} aria-label={nom}>
      <ul>
        {entrees.map((e) => (
          <li key={e.chemin}>
            <Link href={e.chemin} aria-current={ici === e.chemin ? 'page' : undefined}>
              <Icone nom={e.icone} taille={18} />
              <span>{e.libelle}</span>
            </Link>
          </li>
        ))}
      </ul>
    </nav>
  );
}
