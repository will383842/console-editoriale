'use client';

import type { Role } from '@console/noyau';
import Link from 'next/link';
import { usePathname } from 'next/navigation';
import s from './gabarit.module.css';

const ENTREES: { chemin: string; libelle: string; roles: Role[] }[] = [
  { chemin: '/', libelle: 'Aujourd’hui', roles: ['proprietaire', 'assistant'] },
  { chemin: '/bibliotheque', libelle: 'Fiches', roles: ['proprietaire', 'assistant'] },
  { chemin: '/usages', libelle: 'Usages', roles: ['proprietaire', 'assistant'] },
  { chemin: '/sorties', libelle: 'Sorties', roles: ['proprietaire', 'assistant', 'lecteur'] },
  { chemin: '/donnees', libelle: 'Données', roles: ['proprietaire'] },
  { chemin: '/reglages', libelle: 'Réglages', roles: ['proprietaire', 'assistant', 'lecteur'] },
];

export function Menu({ role }: { role: Role }) {
  const ici = usePathname();
  const actif = (chemin: string) =>
    chemin === '/' ? ici === '/' : ici.startsWith(chemin) || (chemin === '/bibliotheque' && ici.startsWith('/fiches'));
  return (
    <nav className={s.menu} aria-label="Menu principal">
      <ul>
        {ENTREES.filter((e) => e.roles.includes(role)).map((e) => (
          <li key={e.chemin}>
            <Link href={e.chemin} aria-current={actif(e.chemin) ? 'page' : undefined}>
              {e.libelle}
            </Link>
          </li>
        ))}
      </ul>
    </nav>
  );
}
