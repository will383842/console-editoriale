import type { Metadata } from 'next';
import { redirect } from 'next/navigation';
import { Message } from '@/composants/Message';
import { nombreDeComptes } from '@/serveur/comptes';
import { base, sessionCourante } from '@/serveur/next';
import { RAPPEL_SITE } from '../(prive)/fiches/textes';
import { Formulaire } from './Formulaire';

export const metadata: Metadata = { title: 'Connexion' };

/** Après une restauration, tout le monde est déconnecté : le bilan se lit ici. Un nombre, rien d'autre. */
function bilan(eteintes: string | undefined): string | null {
  if (!eteintes || !/^\d{1,6}$/.test(eteintes)) return null;
  const n = Number(eteintes);
  if (n === 0) return 'Restauration faite. Aucune fiche n’a été éteinte. Connectez-vous à nouveau.';
  return `Restauration faite. ${n > 1 ? `${n} fiches ont été éteintes` : '1 fiche a été éteinte'}. ${RAPPEL_SITE} Connectez-vous à nouveau.`;
}

export default async function Page({ searchParams }: { searchParams: Promise<Record<string, string | string[] | undefined>> }) {
  if (await sessionCourante()) redirect('/');
  if (nombreDeComptes((await base()).db) === 0) redirect('/premier-demarrage');
  const { session, eteintes } = await searchParams;
  const restauration = bilan(typeof eteintes === 'string' ? eteintes : undefined);
  return (
    <main className="seul pile">
      <h1>Connexion</h1>
      {session === 'finie' && (
        <Message ton="attention">
          Votre session est terminée. Votre dernier geste n’a pas été fait. Reconnectez-vous, puis recommencez.
        </Message>
      )}
      {restauration && <Message ton="succes">{restauration}</Message>}
      <Formulaire />
    </main>
  );
}
