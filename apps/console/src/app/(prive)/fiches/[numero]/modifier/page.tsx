import { LIMITES } from '@console/donnees';
import { versionEnAttente, versionValidee } from '@console/noyau';
import type { Metadata } from 'next';
import { notFound } from 'next/navigation';
import { IMAGE_ASSISTANT_MAX } from '@/serveur/envois';
import { lireFiche } from '@/serveur/fiches';
import { tailles } from '@/serveur/images';
import { exigerSession } from '@/serveur/next';
import { listerSupports, listerTypes } from '@/serveur/reglages';
import { EQUIPE } from '@/serveur/roles';
import { modifierFiche } from '../../actions';
import { Formulaire } from '../../Formulaire';
import { versSaisie } from '../../saisie';

export const metadata: Metadata = { title: 'Modifier la fiche' };

export default async function Page({ params }: { params: Promise<{ numero: string }> }) {
  const lecture = await exigerSession(EQUIPE);
  const lue = lireFiche(lecture, (await params).numero);
  if (!lue || lue.fiche.archiveeLe) notFound();
  const { fiche } = lue;
  const proprietaire = lecture.session.compte.role === 'proprietaire';
  const retour = `/fiches/${encodeURIComponent(fiche.numero)}`;
  const empreinte = (versionEnAttente(fiche) ?? versionValidee(fiche))?.image;
  const taille = empreinte ? tailles(lecture.db, [empreinte]).get(empreinte) : undefined;
  return (
    <>
      <h1>Modifier la fiche {fiche.numero}</h1>
      <Formulaire
        action={modifierFiche}
        valeurs={versSaisie(fiche)}
        numero={fiche.numero}
        revision={lue.revision}
        types={listerTypes(lecture.db).filter((t) => t.actif || t.code === fiche.type)}
        supports={listerSupports(lecture)}
        montrerRisque={proprietaire || fiche.partageeAvecAssistant}
        montrerReponses={proprietaire || fiche.partageeAvecAssistant}
        avertissement={
          fiche.allumee
            ? proprietaire
              ? 'Cette fiche est allumée. Ce qui est public change dès l’enregistrement, après votre confirmation. Un nouveau texte attend d’abord d’être validé.'
              : 'Cette fiche est allumée. Seul le propriétaire peut changer ce qui est visible dehors.'
            : undefined
        }
        annuler={retour}
        image={empreinte && taille ? { empreinte, ...taille, alt: fiche.titrePublic || fiche.titre } : null}
        limiteImage={proprietaire ? LIMITES.image : IMAGE_ASSISTANT_MAX}
        envoiLimite={!proprietaire}
      />
    </>
  );
}
