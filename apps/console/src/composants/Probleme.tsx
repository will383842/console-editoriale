'use client';

import { useEffect, useState } from 'react';
import { Bouton, LienBouton } from './Bouton';
import { sessionFinie } from './coupure';
import { Dessin } from './Dessin';
import { Message } from './Message';

/** Ni « fait » ni « pas fait » : après une coupure, on ne sait pas. Mais on sait si la session est finie. */
export function Probleme() {
  const [finie, setFinie] = useState(false);
  useEffect(() => {
    let montre = true;
    void sessionFinie().then((v) => montre && setFinie(v));
    return () => {
      montre = false;
    };
  }, []);
  return (
    <>
      <Dessin nom="panne" />
      <h1>{finie ? 'Reconnectez-vous' : 'Un problème est survenu'}</h1>
      <Message ton="probleme">
        {finie
          ? 'Votre session est terminée. Reconnectez-vous, puis vérifiez avant de recommencer votre geste.'
          : 'La réponse n’est pas arrivée. Votre geste a peut-être été fait : rechargez la page et vérifiez avant de recommencer.'}
      </Message>
      {finie ? (
        <LienBouton grand href="/connexion">Se reconnecter</LienBouton>
      ) : (
        <Bouton grand icone="restaurer" onClick={() => window.location.reload()}>Recharger la page</Bouton>
      )}
    </>
  );
}
