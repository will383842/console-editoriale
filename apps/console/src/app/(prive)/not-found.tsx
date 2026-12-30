import { LienBouton } from '@/composants/Bouton';
import s from '@/composants/composants.module.css';
import { Dessin } from '@/composants/Dessin';

/** Dans l'espace connecté, le gabarit a déjà sa zone principale : on n'en ouvre pas une seconde. */
export default function Introuvable() {
  return (
    <div className={`${s.erreurPage} pile`}>
      <Dessin nom="recherche" />
      <h1>Page introuvable</h1>
      <p>Cette page n’existe pas, ou vous n’y avez pas accès.</p>
      <LienBouton href="/">Retour à l’accueil</LienBouton>
    </div>
  );
}
