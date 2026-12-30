'use client';

import s from '@/composants/composants.module.css';
import { Probleme } from '@/composants/Probleme';

export default function Erreur() {
  return (
    <main className={`${s.erreurPage} pile`}>
      <Probleme />
    </main>
  );
}
