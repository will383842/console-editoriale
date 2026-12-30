'use client';

import { Bouton } from '@/composants/Bouton';
import { Message } from '@/composants/Message';

export default function Erreur({ reset }: { reset: () => void }) {
  return (
    <main className="seul pile">
      <h1>Un problème est survenu</h1>
      <Message ton="probleme">Rien n’a été publié. Réessayez.</Message>
      <Bouton onClick={reset}>Réessayer</Bouton>
    </main>
  );
}
