'use client';

import s from '@/composants/composants.module.css';
import { Probleme } from '@/composants/Probleme';

/** Dans l'espace connecté, le gabarit a déjà sa zone principale : on n'en ouvre pas une seconde. */
export default function Erreur() {
  return (
    <div className={`${s.erreurPage} pile`}>
      <Probleme />
    </div>
  );
}
