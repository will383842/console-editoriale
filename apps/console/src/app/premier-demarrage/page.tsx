import type { Metadata } from 'next';
import { redirect } from 'next/navigation';
import { connection } from 'next/server';
import { Seuil } from '@/composants/Seuil';
import { nombreDeComptes } from '@/serveur/comptes';
import { base } from '@/serveur/next';
import { Formulaire } from './Formulaire';

export const metadata: Metadata = { title: 'Premier démarrage' };

export default async function Page() {
  // La base ne s'ouvre jamais pendant la construction.
  await connection();
  if (nombreDeComptes((await base()).db) > 0) redirect('/connexion');
  return (
    <Seuil dessin="lampe" titre="Premier démarrage">
      <p>Créez votre compte. Le code est affiché dans le terminal du serveur.</p>
      <Formulaire />
    </Seuil>
  );
}
