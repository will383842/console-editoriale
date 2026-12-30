'use client';

/** Toutes les rubriques. L'envoi ne vide jamais les cases : la saisie n'est pas perdue. */
import { PUBLICS } from '@console/noyau';
import { unstable_rethrow } from 'next/navigation';
import { startTransition, useActionState, useState } from 'react';
import { Bouton, LienBouton } from '@/composants/Bouton';
import { BoutonEnvoi } from '@/composants/BoutonEnvoi';
import { Case, Champ, Liste, ZoneTexte } from '@/composants/Champ';
import { Message } from '@/composants/Message';
import type { EtatFiche } from './actions';
import s from './fiches.module.css';
import type { Saisie } from './saisie';
import { PUBLICS_ECRITS, RAPPEL_INTIME } from './textes';

const COUPURE =
  'La réponse n’est pas arrivée. Votre saisie est toujours là. Elle a peut-être été enregistrée : vérifiez la fiche avant de recommencer.';

interface Personne {
  nom: string;
  accordEcrit: boolean;
  piece: string | null;
}

export function Formulaire({
  action,
  valeurs,
  numero,
  revision = 0,
  types,
  supports,
  montrerRisque,
  montrerReponses,
  avertissement,
  annuler,
}: {
  action: (avant: EtatFiche, donnees: FormData) => Promise<EtatFiche>;
  valeurs: Saisie;
  numero?: string;
  revision?: number;
  types: { code: string; nom: string }[];
  supports: string[];
  montrerRisque: boolean;
  montrerReponses: boolean;
  avertissement?: string;
  annuler: string;
}) {
  const [etat, envoyer, enCours] = useActionState(
    async (avant: EtatFiche & { revision: number }, donnees: FormData) => {
      let suite: EtatFiche;
      try {
        suite = await action(avant, donnees);
      } catch (erreur) {
        // Une redirection passe par ici : on la laisse faire. Le reste est une coupure.
        unstable_rethrow(erreur);
        return { ...avant, message: COUPURE };
      }
      return { ...suite, revision: suite.conflit?.revision ?? avant.revision };
    },
    { revision },
  );
  // Ce qui était affiché à l'ouverture, pour ne reporter que les vrais changements.
  const [ouverture] = useState(valeurs);
  const depart = JSON.parse(ouverture.personnes || '[]') as Personne[];
  const [rangs, setRangs] = useState(Math.max(1, depart.length));
  const erreur = (c: string) => etat.champs?.[c];
  const champ = (c: keyof Saisie) => ({ name: c, defaultValue: ouverture[c] ?? '', erreur: erreur(c) });
  const ouvert = (...cles: (keyof Saisie)[]) =>
    cles.some((c) => erreur(c) || (ouverture[c] ?? '').replace('[]', '')) || undefined;

  return (
    <form
      className="pile"
      noValidate
      onSubmit={(evenement) => {
        evenement.preventDefault();
        const bouton = (evenement.nativeEvent as SubmitEvent).submitter;
        const donnees = new FormData(evenement.currentTarget, bouton);
        startTransition(() => envoyer(donnees));
      }}
    >
      <Message ton="info">{RAPPEL_INTIME}</Message>
      {avertissement && <Message ton="attention">{avertissement}</Message>}
      {numero && (
        <>
          <input type="hidden" name="numero" value={numero} />
          <input type="hidden" name="revision" value={etat.revision} />
          <input type="hidden" name="avant" value={JSON.stringify(ouverture)} />
        </>
      )}

      <section className={s.carte} aria-label="L’essentiel">
        <Liste
          libelle="Type"
          {...champ('type')}
          choix={[{ valeur: '', libelle: 'Choisissez un type' }, ...types.map((t) => ({ valeur: t.code, libelle: t.nom }))]}
        />
        <Champ libelle="Titre de travail" aide="Pour vous repérer. Il ne sort jamais." required {...champ('titre')} />
        <Champ libelle="Titre public" aide="Celui que les autres liront." {...champ('titrePublic')} />
        <ZoneTexte
          libelle="Texte public"
          aide="Les mots exacts. Ils attendent votre validation avant de pouvoir sortir."
          rows={6}
          {...champ('texte')}
        />
        <ZoneTexte libelle="Résumé" aide="Pour vous. Il ne sort pas." rows={3} {...champ('resume')} />
      </section>

      <section className={s.carte} aria-label="D’où ça vient et pour qui">
        <Champ libelle="Source" {...champ('source')} />
        <Champ libelle="Auteur" {...champ('auteur')} />
        <Champ libelle="Date de l’événement" type="date" {...champ('dateEvenement')} />
        <Champ libelle="Lien" type="url" placeholder="https://" {...champ('lien')} />
        <fieldset className={s.groupe}>
          <legend>Publics</legend>
          <div className="rangee">
            {PUBLICS.map((p) => (
              <Case
                key={p}
                libelle={PUBLICS_ECRITS[p]}
                name="publics"
                value={p}
                defaultChecked={(ouverture.publics ?? '').split(',').includes(p)}
              />
            ))}
          </div>
        </fieldset>
        <Champ libelle="Étiquettes" aide="Séparées par des virgules." {...champ('etiquettes')} />
      </section>

      <details className={s.repli} open={ouvert('contenuDeTiers', 'titulaire', 'usagePermis', 'piece', 'finLe', 'personnes')}>
        <summary>Droits et personnes citées</summary>
        <div className={s.dedans}>
          <Case libelle="Ce contenu appartient à quelqu’un d’autre" name="contenuDeTiers" defaultChecked={ouverture.contenuDeTiers === 'oui'} />
          <Champ libelle="Titulaire des droits" aide="Obligatoire pour un contenu de tiers." {...champ('titulaire')} />
          <Champ libelle="Usage permis" aide="Obligatoire pour un contenu de tiers." {...champ('usagePermis')} />
          <Champ libelle="Pièce des droits" {...champ('piece')} />
          <Champ libelle="Fin des droits" type="date" {...champ('finLe')} />
          {Array.from({ length: rangs }, (_, i) => (
            <fieldset key={i} className={`${s.groupe} ${s.personne}`}>
              <legend>Personne citée {i + 1}</legend>
              <Champ libelle="Nom" name={`personne.${i}.nom`} defaultValue={depart[i]?.nom ?? ''} aide="Videz le nom pour la retirer." />
              <Case libelle="Accord écrit reçu" name={`personne.${i}.accord`} defaultChecked={depart[i]?.accordEcrit} />
              <Champ libelle="Pièce de l’accord" name={`personne.${i}.piece`} defaultValue={depart[i]?.piece ?? ''} />
            </fieldset>
          ))}
          <Bouton variante="secondaire" onClick={() => setRangs(rangs + 1)}>
            Ajouter une personne
          </Bouton>
        </div>
      </details>

      <details className={s.repli} open={ouvert('dependances', 'reponsesRequises')}>
        <summary>Liens avec d’autres fiches</summary>
        <div className={s.dedans}>
          <Champ
            libelle="Fiches nécessaires"
            aide="Leurs numéros. Elles doivent être allumées pour que celle-ci sorte."
            {...champ('dependances')}
          />
          {montrerReponses && (
            <Champ libelle="Réponses requises" aide="Leurs numéros. Leurs mots doivent être validés." {...champ('reponsesRequises')} />
          )}
        </div>
      </details>

      <details className={s.repli} open={ouvert('supports', 'rappelLe', 'signal', 'risque')}>
        <summary>Suivi</summary>
        <div className={s.dedans}>
          <Champ
            libelle="Supports"
            aide={`Séparés par des virgules.${supports.length ? ` Déjà utilisés : ${supports.join(', ')}.` : ''}`}
            {...champ('supports')}
          />
          <Champ libelle="Rappel prévu" type="date" aide="Un simple rappel. Rien ne s’allumera tout seul." {...champ('rappelLe')} />
          <Champ libelle="Signal" {...champ('signal')} />
          {montrerRisque && <ZoneTexte libelle="Risque" rows={3} {...champ('risque')} />}
        </div>
      </details>

      {etat.message && (
        <Message ton={etat.confirmer ? 'attention' : 'probleme'}>
          <p>{etat.message}</p>
          {etat.conflit && (
            <>
              <p>Changé par ailleurs : {etat.conflit.autres.join(', ') || 'un état de la fiche'}.</p>
              {etat.conflit.communs.length > 0 && (
                <p>Vous avez aussi changé : {etat.conflit.communs.join(', ')}. Votre version la remplacerait.</p>
              )}
              <p>Seules les rubriques que vous avez changées seront enregistrées.</p>
              <p>
                <a className={s.liens} href={`/fiches/${numero}`} target="_blank">
                  Voir la fiche à jour (nouvel onglet)
                </a>
              </p>
            </>
          )}
        </Message>
      )}
      <div className="rangee">
        {etat.confirmer ? (
          <BoutonEnvoi name="confirme" value="oui" disabled={enCours}>
            Oui, remplacer dans l’export
          </BoutonEnvoi>
        ) : (
          <BoutonEnvoi disabled={enCours}>{etat.conflit ? 'Enregistrer ma saisie' : numero ? 'Enregistrer' : 'Ajouter la fiche'}</BoutonEnvoi>
        )}
        <LienBouton variante="discret" href={annuler}>
          Annuler
        </LienBouton>
      </div>
    </form>
  );
}
