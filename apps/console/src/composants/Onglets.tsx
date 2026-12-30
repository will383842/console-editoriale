'use client';

import Link from 'next/link';
import { usePathname } from 'next/navigation';
import s from './onglets.module.css';

/** Les pages d'une même rubrique. La page en cours est soulignée et annoncée. */
export function Onglets({ nom, entrees }: { nom: string; entrees: { chemin: string; libelle: string }[] }) {
  const ici = usePathname();
  return (
    <nav className={s.onglets} aria-label={nom}>
      <ul>
        {entrees.map((e) => (
          <li key={e.chemin}>
            <Link href={e.chemin} aria-current={ici === e.chemin ? 'page' : undefined}>
              {e.libelle}
            </Link>
          </li>
        ))}
      </ul>
    </nav>
  );
}
