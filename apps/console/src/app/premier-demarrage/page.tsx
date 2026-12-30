import type { Metadata } from 'next';
import { redirect } from 'next/navigation';
import { connection } from 'next/server';
import { nombreDeComptes } from '@/serveur/comptes';
import { base } from '@/serveur/next';
import { Formulaire } from './Formulaire';

export const metadata: Metadata = { title: 'Premier démarrage' };

export default async function Page() {
  // La base ne s'ouvre jamais pendant la construction.
  await connection();
  if (nombreDeComptes((await base()).db) > 0) redirect('/connexion');
  return (
    <main className="seul pile">
      <h1>Premier démarrage</h1>
      <p>Créez le compte du propriétaire. Le code est affiché dans le terminal du serveur.</p>
      <Formulaire />
    </main>
  );
}
