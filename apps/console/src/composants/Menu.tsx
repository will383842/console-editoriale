'use client';

import type { Role } from '@console/noyau';
import Link from 'next/link';
import { usePathname } from 'next/navigation';
import { Icone, type NomIcone } from './Icone';
import s from './gabarit.module.css';

interface Entree {
  chemin: string;
  libelle: string;
  icone: NomIcone;
  roles: Role[];
}
const ENTREES: Entree[] = [
  { chemin: '/', libelle: 'Aujourd’hui', icone: 'aujourdhui', roles: ['proprietaire', 'assistant'] },
  { chemin: '/bibliotheque', libelle: 'Fiches', icone: 'fiches', roles: ['proprietaire', 'assistant'] },
  { chemin: '/sorties', libelle: 'Préparer', icone: 'sorties', roles: ['proprietaire', 'assistant'] },
  { chemin: '/sorties', libelle: 'Public', icone: 'sorties', roles: ['lecteur'] },
  { chemin: '/usages', libelle: 'Déjà sorti', icone: 'usages', roles: ['proprietaire', 'assistant'] },
  { chemin: '/donnees', libelle: 'Données', icone: 'donnees', roles: ['proprietaire'] },
  { chemin: '/reglages', libelle: 'Réglages', icone: 'reglages', roles: ['proprietaire', 'assistant', 'lecteur'] },
];
/** Au téléphone, la barre du bas tient en cinq cases : au-delà, la fin passe sous « Plus ». */
const CASES = 5;

export function Menu({ role }: { role: Role }) {
  const ici = usePathname();
  const actif = (chemin: string) =>
    chemin === '/' ? ici === '/' : ici.startsWith(chemin) || (chemin === '/bibliotheque' && ici.startsWith('/fiches'));
  const entrees = ENTREES.filter((e) => e.roles.includes(role));
  const suite = entrees.length > CASES ? entrees.slice(CASES - 1) : [];
  const lien = (e: Entree) => (
    <Link href={e.chemin} aria-current={actif(e.chemin) ? 'page' : undefined}>
      <Icone nom={e.icone} taille={22} />
      <span>{e.libelle}</span>
    </Link>
  );
  return (
    <nav className={s.menu} aria-label="Menu principal">
      <ul>
        {entrees.map((e) => (
          <li key={e.chemin} className={suite.includes(e) ? s.large : undefined}>
            {lien(e)}
          </li>
        ))}
        {suite.length > 0 && (
          <li className={s.plus}>
            {/* La clé suit l'adresse : le volet se referme quand on change d'écran. */}
            <details key={ici}>
              <summary data-actif={suite.some((e) => actif(e.chemin)) || undefined}>
                <Icone nom="plus_menu" taille={22} />
                <span>Plus</span>
              </summary>
              <ul>
                {suite.map((e) => (
                  <li key={e.chemin}>{lien(e)}</li>
                ))}
              </ul>
            </details>
          </li>
        )}
      </ul>
    </nav>
  );
}
