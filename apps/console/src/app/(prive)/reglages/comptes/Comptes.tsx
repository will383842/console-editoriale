'use client';

import type { Role } from '@console/noyau';
import { useActionState, useState } from 'react';
import { Bouton } from '@/composants/Bouton';
import { BoutonEnvoi } from '@/composants/BoutonEnvoi';
import { Champ, Liste } from '@/composants/Champ';
import { Confirmation } from '@/composants/Confirmation';
import { garderLaSaisie } from '@/composants/coupure';
import { Etiquette } from '@/composants/Etiquette';
import { Icone, type NomIcone } from '@/composants/Icone';
import { TitreBloc } from '@/composants/TitreBloc';
import type { CompteListe } from '@/serveur/comptes';
import s from '../../donnees/ecran.module.css';
import { Retour } from '../../donnees/Retour';
import type { Reponse } from '../../donnees/serveur/reponse';
import { activation, invitation, retirerInvitation, role as changerRole } from '../actions';
import type { InvitationEnAttente } from '../serveur/comptes';

const inviter = garderLaSaisie(invitation);

const ROLES: Record<Role, string> = { proprietaire: 'Propriétaire', assistant: 'Assistant', lecteur: 'Lecteur' };
const CHOIX = Object.entries(ROLES).map(([valeur, libelle]) => ({ valeur, libelle }));

const INVITES: { valeur: Role; icone: NomIcone; droit: string }[] = [
  { valeur: 'assistant', icone: 'modifier', droit: 'Prépare les fiches.' },
  { valeur: 'lecteur', icone: 'a_valider', droit: 'Voit seulement ce qui est public.' },
];

export function Inviter() {
  const [etat, action, envoi] = useActionState(inviter, {} as Reponse<{ lien: string; jusquau: string }>);
  const [copie, setCopie] = useState('');
  return (
    <section className={s.bloc}>
      <TitreBloc icone="ajouter">Inviter quelqu’un</TitreBloc>
      {etat.donnees && (
        <>
          <p role="status">
            <strong>Envoyez ce lien à la personne. Il ne sera plus montré.</strong> Il sert une fois, jusqu’au{' '}
            {etat.donnees.jusquau}.
          </p>
          <code className={s.lien} data-lien>
            {etat.donnees.lien}
          </code>
          <div className="rangee">
            <Bouton
              variante="secondaire"
              onClick={() =>
                navigator.clipboard.writeText(etat.donnees!.lien).then(
                  () => setCopie(etat.donnees!.lien),
                  () => setCopie(''),
                )
              }
            >
              {copie === etat.donnees.lien ? 'Lien copié' : 'Copier le lien'}
            </Bouton>
          </div>
        </>
      )}
      <form action={action} className="pile">
        <Champ libelle="Son nom" name="nom" required defaultValue={etat.valeurs?.nom} erreur={etat.champs?.nom} />
        <Champ
          libelle="Son identifiant"
          aide="Sans espace. Il servira à se connecter."
          name="identifiant"
          autoCapitalize="none"
          autoComplete="off"
          required
          defaultValue={etat.valeurs?.identifiant}
          erreur={etat.champs?.identifiant}
        />
        <fieldset className={s.choix} key={etat.valeurs?.role}>
          <legend>Son rôle</legend>
          {INVITES.map((r) => (
            <label key={r.valeur}>
              <Icone nom={r.icone} />
              <strong>{ROLES[r.valeur]}</strong>
              <span className={s.doux}>{r.droit}</span>
              <input type="radio" name="role" value={r.valeur} defaultChecked={(etat.valeurs?.role ?? 'assistant') === r.valeur} />
            </label>
          ))}
        </fieldset>
        <BoutonEnvoi disabled={envoi}>Créer le lien</BoutonEnvoi>
        {!etat.champs?.identifiant && <Retour etat={etat} />}
      </form>
    </section>
  );
}

function Compte({ c, moi }: { c: CompteListe; moi: boolean }) {
  const [etatRole, actionRole] = useActionState(changerRole, {});
  const [etatActif, actionActif] = useActionState(activation, {});
  const [voulu, setVoulu] = useState<string>(c.role);
  return (
    <li>
      <span className={s.pastille}>
        <Icone nom="personne" />
      </span>
      <p>
        <strong>{c.nom}</strong> <span className={s.doux}>· {c.identifiant}</span>
        <br />
        <span className={s.doux}>
          {ROLES[c.role]}
          {c.doubleFacteur ? ' · code au téléphone' : ''}
        </span>
      </p>
      <Etiquette ton={c.actif ? 'succes' : 'neutre'}>{moi ? 'Vous' : c.actif ? 'Actif' : 'Coupé'}</Etiquette>
      {!moi && (
        <details className={`${s.replie} ${s.plein}`}>
          <summary>Modifier {c.nom}</summary>
          <Liste libelle="Rôle" value={voulu} onChange={(e) => setVoulu(e.target.value)} choix={CHOIX} />
          <div className="rangee">
            {voulu !== c.role && (
              <Confirmation
                libelle="Changer le rôle"
                titre={`Donner le rôle « ${ROLES[voulu as Role]} » à ${c.nom} ?`}
                confirmer="Changer"
                action={actionRole}
                champs={{ id: c.id, role: voulu }}
              >
                <p>
                  {voulu === 'proprietaire'
                    ? 'Un propriétaire peut tout faire : allumer, exporter, gérer les comptes.'
                    : 'Ce compte devra se reconnecter.'}
                </p>
              </Confirmation>
            )}
            <Confirmation
              libelle={c.actif ? 'Couper le compte' : 'Rouvrir le compte'}
              titre={c.actif ? `Couper le compte de ${c.nom} ?` : `Rouvrir le compte de ${c.nom} ?`}
              confirmer={c.actif ? 'Couper' : 'Rouvrir'}
              action={actionActif}
              champs={{ id: c.id, actif: c.actif ? 'non' : 'oui' }}
            >
              <p>{c.actif ? 'Cette personne ne pourra plus entrer.' : 'Cette personne pourra de nouveau entrer.'}</p>
            </Confirmation>
          </div>
          <Retour etat={etatRole} />
          <Retour etat={etatActif} />
        </details>
      )}
    </li>
  );
}

function Attente({ invitations }: { invitations: InvitationEnAttente[] }) {
  const [etat, action, envoi] = useActionState(retirerInvitation, {});
  if (invitations.length === 0 && !etat.succes) return null;
  return (
    <section className={s.bloc}>
      <TitreBloc icone="liens">Liens pas encore utilisés</TitreBloc>
      <Retour etat={etat} />
      <ul className={s.liste}>
        {invitations.map((i) => (
          <li key={i.id}>
            <p>
              <strong>{i.nom}</strong> <span className={s.doux}>· {ROLES[i.role]}</span>
            </p>
            <form action={action}>
              <input type="hidden" name="id" value={i.id} />
              <BoutonEnvoi variante="secondaire" disabled={envoi} aria-label={`Annuler le lien de ${i.nom}`}>
                Annuler le lien
              </BoutonEnvoi>
            </form>
          </li>
        ))}
      </ul>
    </section>
  );
}

export function Comptes({
  comptes,
  invitations,
  moi,
}: {
  comptes: CompteListe[];
  invitations: InvitationEnAttente[];
  moi: string;
}) {
  return (
    <div className={s.grille}>
      <div className={s.pile2}>
        <section className={s.bloc}>
          <TitreBloc icone="equipe">Qui a un accès</TitreBloc>
          <ul className={s.liste}>
            {comptes.map((c) => (
              // La clé suit le rôle et l'état : le formulaire repart à jour.
              <Compte key={`${c.id}-${c.role}-${c.actif}`} c={c} moi={c.id === moi} />
            ))}
          </ul>
        </section>
        <Attente invitations={invitations} />
      </div>
      <Inviter />
    </div>
  );
}
