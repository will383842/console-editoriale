'use client';

import { Bouton } from '@/composants/Bouton';
import { Message } from '@/composants/Message';

/** Ni « fait » ni « pas fait » : après une coupure, on ne sait pas. */
export default function Erreur() {
  return (
    <main className="seul pile">
      <h1>Un problème est survenu</h1>
      <Message ton="probleme">
        La réponse n’est pas arrivée. Votre geste a peut-être été fait : rechargez la page et vérifiez avant de recommencer.
      </Message>
      <Bouton onClick={() => window.location.reload()}>Recharger la page</Bouton>
    </main>
  );
}
