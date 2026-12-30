import type { Metadata } from 'next';
import { redirect } from 'next/navigation';
import type { ReactNode } from 'react';
import { LienBouton } from '@/composants/Bouton';
import { EtatVide } from '@/composants/EtatVide';
import { Etiquette } from '@/composants/Etiquette';
import { base, exigerSession, sessionCourante } from '@/serveur/next';
import { EQUIPE } from '@/serveur/roles';
import { listerSauvegardes } from '@/serveur/sauvegarde';
import { RAPPEL_SITE } from './fiches/textes';
import { dateFr, momentFr, pluriel } from './usages/format';
import { LienFiche } from './usages/Lignes';
import { LIGNES_PAR_BLOC, lireAujourdhui, type LigneDatee, type LigneFiche } from './usages/lecture';
import s from './usages/suivi.module.css';

export const metadata: Metadata = { title: 'Aujourd’hui' };

function Bloc<T extends LigneFiche>({
  id, titre, lignes, detail, note,
}: { id: string; titre: string; lignes: T[]; note?: string; detail?: (l: T) => ReactNode }) {
  if (lignes.length === 0) return null;
  return (
    <section className={s.bloc} id={id}>
      <h2>{titre}</h2>
      {note && <p className={s.doux}>{note}</p>}
      <ul className={s.liste}>
        {lignes.slice(0, LIGNES_PAR_BLOC).map((l) => (
          <li key={l.numero}>
            <LienFiche numero={l.numero} titre={l.titre}>
              {detail?.(l)}
            </LienFiche>
          </li>
        ))}
      </ul>
      {lignes.length > LIGNES_PAR_BLOC && (
        <p className={s.doux}>Et {pluriel(lignes.length - LIGNES_PAR_BLOC, 'autre', 'autres')} dans vos fiches.</p>
      )}
    </section>
  );
}

const echeance = (passe: string, avenir: string) =>
  function Echeance(l: LigneDatee) {
    return <Etiquette ton={l.passe ? 'probleme' : 'attention'}>{`${l.passe ? passe : avenir} ${dateFr(l.le)}`}</Etiquette>;
  };

export default async function Page() {
  if ((await sessionCourante())?.compte.role === 'lecteur') redirect('/sorties');
  const lecture = await exigerSession(EQUIPE);
  const proprietaire = lecture.session.compte.role === 'proprietaire';
  const a = lireAujourdhui(lecture, new Date().toISOString());
  const sauvegarde = listerSauvegardes((await base()).dossier).at(-1);

  const aRegler = a.retenues.length + a.eteintesEnLigne.length;
  const attente = proprietaire ? 'Attendent votre oui' : 'Attendent le oui du propriétaire';
  const geste: [string, string] = a.eteintesEnLigne.length
    ? ['Voir ce qui est à retirer', '/usages']
    : a.retenues.length
      ? ['Voir ce qui bloque', `/fiches/${a.retenues[0]!.numero}`]
      : proprietaire && a.aValider.length
        ? ['Relire le premier texte', `/fiches/${a.aValider[0]!.numero}`]
        : a.allumees.length
          ? ['Préparer une sortie', '/sorties']
          : ['Ouvrir les fiches', '/bibliotheque'];
  const compteurs: [string, number, string][] = [
    ['Allumées', a.allumees.length, 'allumees'],
    [attente, a.aValider.length, 'a-valider'],
    ['Rappels', a.rappels.length, 'rappels'],
    ['Droits à surveiller', a.droits.length, 'droits'],
  ];
  const rien = aRegler + a.allumees.length + a.aValider.length + a.rappels.length + a.droits.length === 0;

  return (
    <div className={s.page}>
      <h1>Aujourd’hui</h1>
      <dl className={s.reperes}>
        <div>
          <dt>Prochain allumage possible :</dt>
          <dd>{a.prochainAllumage === a.jour ? 'dès aujourd’hui' : `le ${dateFr(a.prochainAllumage)}`}</dd>
        </div>
        <div>
          <dt>Dernière sauvegarde :</dt>
          <dd>{sauvegarde ? momentFr(sauvegarde.faiteLe) : 'aucune pour le moment'}</dd>
        </div>
      </dl>
      <ul className={s.compteurs}>
        {compteurs.map(([libelle, nombre, ancre]) => (
          <li key={ancre}>
            {nombre > 0 ? (
              <a href={`#${ancre}`}>
                <strong>{nombre}</strong> {libelle}
              </a>
            ) : (
              <span className={s.case}>
                <strong>{nombre}</strong> {libelle}
              </span>
            )}
          </li>
        ))}
      </ul>
      <p>
        <LienBouton href={geste[1]}>{geste[0]}</LienBouton>
      </p>
      {rien && (
        <EtatVide titre="Rien à faire pour le moment">
          Vous verrez ici ce qui est allumé, ce qui attend un oui, les rappels et les droits qui expirent bientôt.
        </EtatVide>
      )}
      <Bloc
        id="en-ligne"
        titre="Éteintes mais encore en ligne"
        lignes={a.eteintesEnLigne}
        detail={() => <Etiquette ton="probleme">À retirer</Etiquette>}
      />
      <Bloc
        id="retenues"
        titre="Allumées, mais retenues"
        lignes={a.retenues}
        note={`Elles ne sortent plus dans l’export. ${RAPPEL_SITE}`}
        detail={(l) => <span className={s.raison}>{l.raisons.join(' ')}</span>}
      />
      <Bloc id="a-valider" titre={attente} lignes={a.aValider} />
      <Bloc id="rappels" titre="Rappels" lignes={a.rappels} detail={echeance('En retard depuis le', 'Prévu le')} />
      <Bloc id="droits" titre="Droits qui expirent" lignes={a.droits} detail={echeance('Expirés depuis le', 'Fin le')} />
      <Bloc id="allumees" titre="Allumées" lignes={a.allumees} />
    </div>
  );
}
