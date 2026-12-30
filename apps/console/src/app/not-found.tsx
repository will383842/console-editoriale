import { LienBouton } from '@/composants/Bouton';

export default function Introuvable() {
  return (
    <main className="seul pile">
      <h1>Page introuvable</h1>
      <p>Cette page n’existe pas, ou vous n’y avez pas accès.</p>
      <LienBouton href="/">Retour à l’accueil</LienBouton>
    </main>
  );
}
