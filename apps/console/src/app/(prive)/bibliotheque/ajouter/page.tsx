import { LIMITES } from '@console/donnees';
import type { Metadata } from 'next';
import { IMAGE_ASSISTANT_MAX } from '@/serveur/envois';
import { exigerSession } from '@/serveur/next';
import { listerSupports, listerTypes } from '@/serveur/reglages';
import { EQUIPE } from '@/serveur/roles';
import { ajouterFiche } from '../../fiches/actions';
import { Formulaire } from '../../fiches/Formulaire';

export const metadata: Metadata = { title: 'Ajouter une fiche' };

export default async function Page() {
  const lecture = await exigerSession(EQUIPE);
  const proprietaire = lecture.session.compte.role === 'proprietaire';
  return (
    <>
      <h1>Ajouter une fiche</h1>
      <Formulaire
        action={ajouterFiche}
        valeurs={{}}
        types={listerTypes(lecture.db).filter((t) => t.actif)}
        supports={listerSupports(lecture)}
        montrerRisque={proprietaire}
        montrerReponses={proprietaire}
        annuler="/bibliotheque"
        limiteImage={proprietaire ? LIMITES.image : IMAGE_ASSISTANT_MAX}
        envoiLimite={!proprietaire}
      />
    </>
  );
}
