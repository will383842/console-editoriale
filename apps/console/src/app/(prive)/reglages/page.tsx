import type { Metadata } from 'next';
import { exigerSession } from '@/serveur/next';
import { TOUS } from '@/serveur/roles';
import s from '../donnees/ecran.module.css';
import { Entete } from './Entete';
import { DoubleFacteur, MotDePasse } from './MonCompte';
import { monDoubleFacteur } from './serveur/compte';

export const metadata: Metadata = { title: 'Réglages' };

export default async function Page() {
  const { db, session } = await exigerSession(TOUS);
  return (
    <>
      <Entete titre="Réglages" proprietaire={session.compte.role === 'proprietaire'} />
      <div className={s.grille}>
        <DoubleFacteur {...monDoubleFacteur(db, session.compte.id)} />
        <MotDePasse />
      </div>
    </>
  );
}
