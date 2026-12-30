import type { Metadata } from 'next';
import { notFound } from 'next/navigation';
import { Bouton } from '@/composants/Bouton';
import { Case, Champ, Liste, ZoneTexte } from '@/composants/Champ';
import { Confirmation } from '@/composants/Confirmation';
import { EtatVide } from '@/composants/EtatVide';
import { EtiquetteStatut } from '@/composants/Etiquette';
import { Message } from '@/composants/Message';
import { Pagination } from '@/composants/Pagination';
import { Tableau } from '@/composants/Tableau';

export const metadata: Metadata = { title: 'Composants' };

/** Vitrine de travail, absente en production. */
export default function Page() {
  if (process.env.NODE_ENV === 'production') notFound();
  return (
    <main className="seul pile">
      <h1>Composants</h1>
      <div className="rangee">
        <Bouton>Principal</Bouton>
        <Bouton variante="secondaire">Secondaire</Bouton>
        <Bouton variante="discret">Discret</Bouton>
        <Bouton variante="danger">Danger</Bouton>
      </div>
      <Champ libelle="Titre" aide="Le titre de travail ne sort jamais." />
      <Champ libelle="Lien" erreur="Le lien doit commencer par https://." defaultValue="exemple.test" />
      <ZoneTexte libelle="Résumé" />
      <Liste libelle="Type" choix={[{ valeur: 'video', libelle: 'Vidéo' }]} />
      <Case libelle="Accord écrit reçu" />
      <div className="rangee">
        <EtiquetteStatut statut="reserve" />
        <EtiquetteStatut statut="a_valider" />
        <EtiquetteStatut statut="pret" />
        <EtiquetteStatut statut="allume" />
        <EtiquetteStatut statut="archive" />
      </div>
      <Message>Une information.</Message>
      <Message ton="probleme">Quelque chose bloque.</Message>
      <Confirmation libelle="Archiver" titre="Archiver cette fiche ?" confirmer="Archiver">
        <p>Elle quittera les listes. Rien n’est supprimé.</p>
      </Confirmation>
      <Tableau
        titre="Exemple de tableau"
        lignes={[{ numero: 'VID-0001', titre: 'Atelier fictif' }]}
        cle={(l) => l.numero}
        colonnes={[
          { titre: 'Numéro', rendu: (l) => l.numero },
          { titre: 'Titre', rendu: (l) => l.titre },
        ]}
      />
      <Pagination page={2} pages={3} adresse={(n) => `/composants?page=${n}`} />
      <EtatVide titre="Rien ici">Un état vide explique quoi faire.</EtatVide>
    </main>
  );
}
