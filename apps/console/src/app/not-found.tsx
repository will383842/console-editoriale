import { Seuil } from '@/composants/Seuil';
import { LienBouton } from '@/composants/Bouton';

export default function Introuvable() {
  return (
    <Seuil dessin="recherche" titre="Page introuvable">
      <p>Cette page n’existe pas, ou vous n’y avez pas accès.</p>
      <LienBouton href="/">Retour à l’accueil</LienBouton>
    </Seuil>
  );
}
