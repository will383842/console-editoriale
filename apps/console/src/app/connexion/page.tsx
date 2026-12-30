import type { Metadata } from 'next';
import { redirect } from 'next/navigation';
import { nombreDeComptes } from '@/serveur/comptes';
import { base, sessionCourante } from '@/serveur/next';
import { Formulaire } from './Formulaire';

export const metadata: Metadata = { title: 'Connexion' };

export default async function Page() {
  if (await sessionCourante()) redirect('/');
  if (nombreDeComptes((await base()).db) === 0) redirect('/premier-demarrage');
  return (
    <main className="seul pile">
      <h1>Connexion</h1>
      <Formulaire />
    </main>
  );
}
