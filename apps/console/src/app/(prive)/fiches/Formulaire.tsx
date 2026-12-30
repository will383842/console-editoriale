'use client';

/** Toutes les rubriques. L'envoi ne vide jamais les cases : la saisie n'est pas perdue. */
import { PUBLICS } from '@console/noyau';
import { startTransition, useActionState, useEffect, useMemo, useRef, useState } from 'react';
import { Bouton, LienBouton } from '@/composants/Bouton';
import { BoutonEnvoi } from '@/composants/BoutonEnvoi';
import { Case, Champ, ZoneTexte } from '@/composants/Champ';
import { messageDeCoupure } from '@/composants/coupure';
import { Icone } from '@/composants/Icone';
import { IconeType } from '@/composants/IconeType';
import { Message } from '@/composants/Message';
import c from '@/composants/composants.module.css';
import type { EtatFiche } from './actions';
import s from './fiches.module.css';
import { Repli } from './Lecture';
import { ZoneImage, type ImageActuelle } from './ZoneImage';
import type { Saisie } from './saisie';
import { PUBLICS_ECRITS, RAPPEL_INTIME } from './textes';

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
  image,
  limiteImage,
  envoiLimite,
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
  /** L'image de la dernière version. */
  image?: ImageActuelle | null;
  /** En octets : au-delà, le fichier n'est pas envoyé. */
  limiteImage: number;
  /** Vrai pour l'assistant : son envoi entier est limité à 2 Mo. */
  envoiLimite?: boolean;
}) {
  // Sans JavaScript, le formulaire part tout seul vers l'action, et la page revient avec sa réponse.
  const [sansScript, direct] = useActionState(action, {} as EtatFiche);
  const [etatScript, envoyer, enCours] = useActionState(
    async (avant: EtatFiche & { revision: number; envoye?: boolean }, donnees: FormData) => {
      let suite: EtatFiche;
      try {
        suite = await action(avant, donnees);
      } catch (erreur) {
        return { ...avant, envoye: true, message: await messageDeCoupure(erreur) };
      }
      return { ...suite, envoye: true, revision: suite.conflit?.revision ?? avant.revision };
    },
    { revision } as EtatFiche & { revision: number; envoye?: boolean },
  );
  const etat: EtatFiche & { revision: number } = useMemo(
    () =>
      etatScript.envoye
        ? etatScript
        : { ...sansScript, revision: sansScript.conflit?.revision ?? sansScript.depart?.revision ?? revision },
    [etatScript, sansScript, revision],
  );
  // Le premier champ à corriger est montré : le message, lui, est tout en bas.
  const formulaire = useRef<HTMLFormElement>(null);
  useEffect(() => {
    if (!etat.champs) return;
    const fautif = formulaire.current?.querySelector<HTMLElement>('[data-fautif] input, [aria-invalid]');
    for (let repli = fautif?.closest('details'); repli; repli = repli.parentElement?.closest('details')) repli.open = true;
    fautif?.focus({ preventScroll: true });
    (fautif?.closest('[data-fautif]') ?? fautif)?.scrollIntoView({ block: 'center' });
  }, [etat]);
  // Ce qui était affiché à l'ouverture, pour ne reporter que les vrais changements.
  const [ouverture] = useState(valeurs);
  // Les cases montrent l'ouverture ; sans JavaScript, après un refus, ce qui venait d'être saisi.
  const montrees = (!etatScript.envoye && sansScript.valeurs) || ouverture;
  const avant = (!etatScript.envoye && sansScript.depart?.avant) || JSON.stringify(ouverture);
  const depart = JSON.parse(montrees.personnes || '[]') as Personne[];
  const [rangs, setRangs] = useState(Math.max(1, depart.length));
  const erreur = (nom: string) => etat.champs?.[nom];
  const champ = (nom: keyof Saisie) => ({ name: nom, defaultValue: montrees[nom] ?? '', erreur: erreur(nom) });
  const ouvert = (...cles: (keyof Saisie)[]) =>
    cles.some((nom) => erreur(nom) || (montrees[nom] ?? '').replace('[]', ''));

  const nomDuType = types.find((t) => t.code === montrees.type)?.nom;
  const erreurCachee = Object.keys(etat.champs ?? {}).some((nom) => !['type', 'titre', 'texte', 'image'].includes(nom));

  const choixDuType = (
    <fieldset className={s.groupe} aria-describedby={erreur('type') && 'erreur-type'} data-fautif={erreur('type') && 'oui'}>
      <legend className={s.question}>Quel type de fiche ?</legend>
      {erreur('type') && (
        <p className={c.erreur} id="erreur-type">
          <Icone nom="alerte" taille={16} />
          {erreur('type')}
        </p>
      )}
      <div className={s.tuiles}>
        {types.map((t) => (
          <label key={t.code}>
            <IconeType type={t.code} />
            <span>{t.nom}</span>
            <input type="radio" name="type" value={t.code} defaultChecked={montrees.type === t.code} />
          </label>
        ))}
      </div>
    </fieldset>
  );

  const envoyerEcrit = etat.conflit ? 'Enregistrer ma saisie' : numero ? 'Enregistrer' : 'Ajouter la fiche';
  const zoneImage = (
    <ZoneImage
      actuelle={image ?? null}
      limite={limiteImage}
      envoiLimite={envoiLimite}
      erreur={erreur('image')}
    />
  );
  // Sur une fiche photo, l'image passe devant le texte.
  const imageDAbord = !numero || ouverture.type === 'photo';

  return (
    <form
      ref={formulaire}
      className={s.formulaire}
      action={direct}
      noValidate
      onSubmit={(evenement) => {
        evenement.preventDefault();
        const bouton = (evenement.nativeEvent as SubmitEvent).submitter;
        const donnees = new FormData(evenement.currentTarget, bouton);
        startTransition(() => envoyer(donnees));
      }}
    >
      <p className={s.intime}>
        <Icone nom="bouclier" />
        <span>{RAPPEL_INTIME}</span>
      </p>
      {avertissement && <Message ton="attention">{avertissement}</Message>}
      {numero && (
        <>
          <input type="hidden" name="numero" value={numero} />
          <input type="hidden" name="revision" value={etat.revision} />
          <input type="hidden" name="avant" value={avant} />
        </>
      )}

      {/* À la modification, le type est déjà choisi : il se replie. */}
      {!numero && choixDuType}
      {imageDAbord && zoneImage}

      <section className={s.carte} aria-label="L’essentiel">
        <Champ libelle="Titre de travail" aide="Pour vous repérer. Il ne sort jamais." required {...champ('titre')} />
        <ZoneTexte
          libelle="Texte public"
          aide="Les mots exacts. Rien ne sort avant votre validation."
          rows={8}
          {...champ('texte')}
        />
      </section>
      {!imageDAbord && zoneImage}

      <div className={s.precisions}>
        <Repli icone="ajouter" titre={numero ? 'Les précisions' : 'Ajouter des précisions'} ouvert={numero !== undefined || erreurCachee}>
          <Champ libelle="Titre public" aide="Celui que les autres liront." {...champ('titrePublic')} />
          <ZoneTexte libelle="Résumé" aide="Pour vous. Il ne sort pas." rows={2} {...champ('resume')} />
          <div className={s.colonnes}>
            <Champ libelle="Auteur" {...champ('auteur')} />
            <Champ libelle="Date de l’événement" type="date" {...champ('dateEvenement')} />
            <Champ libelle="Lien" type="url" placeholder="https://" {...champ('lien')} />
            <Champ libelle="Source" {...champ('source')} />
            <Champ libelle="Étiquettes" aide="Séparées par des virgules." {...champ('etiquettes')} />
            <fieldset className={s.groupe}>
              <legend>Pour qui ?</legend>
              <div className="rangee">
                {PUBLICS.map((p) => (
                  <Case
                    key={p}
                    libelle={PUBLICS_ECRITS[p]}
                    name="publics"
                    value={p}
                    defaultChecked={(montrees.publics ?? '').split(',').includes(p)}
                  />
                ))}
              </div>
            </fieldset>
          </div>

          {numero && (
            <Repli icone="types" titre={nomDuType ? `Type : ${nomDuType}` : 'Type'} ouvert={erreur('type') !== undefined}>
              {choixDuType}
            </Repli>
          )}

          <Repli
            icone="droits"
            titre="Droits et personnes citées"
            ouvert={ouvert('contenuDeTiers', 'titulaire', 'usagePermis', 'piece', 'finLe', 'personnes')}
          >
            <Case libelle="Ce contenu appartient à quelqu’un d’autre" name="contenuDeTiers" defaultChecked={montrees.contenuDeTiers === 'oui'} />
            <div className={s.colonnes}>
              <Champ libelle="Titulaire des droits" aide="Obligatoire pour un contenu de tiers." {...champ('titulaire')} />
              <Champ libelle="Usage permis" aide="Obligatoire pour un contenu de tiers." {...champ('usagePermis')} />
              <Champ libelle="Pièce des droits" {...champ('piece')} />
              <Champ libelle="Fin des droits" type="date" {...champ('finLe')} />
            </div>
            {Array.from({ length: rangs }, (_, i) => (
              <fieldset key={i} className={`${s.groupe} ${s.personne}`}>
                <legend className="invisible">Personne citée {i + 1}</legend>
                <strong aria-hidden="true">Personne citée {i + 1}</strong>
                <Champ libelle="Nom" name={`personne.${i}.nom`} defaultValue={depart[i]?.nom ?? ''} aide="Videz le nom pour la retirer." />
                <Case libelle="Accord écrit reçu" name={`personne.${i}.accord`} defaultChecked={depart[i]?.accordEcrit} />
                <Champ libelle="Pièce de l’accord" name={`personne.${i}.piece`} defaultValue={depart[i]?.piece ?? ''} />
              </fieldset>
            ))}
            <Bouton variante="secondaire" icone="ajouter" onClick={() => setRangs(rangs + 1)}>
              Ajouter une personne
            </Bouton>
          </Repli>

          <Repli icone="liens" titre="Liens avec d’autres fiches" ouvert={ouvert('dependances', 'reponsesRequises')}>
            <Champ
              libelle="Fiches nécessaires"
              aide="Leurs numéros. Elles doivent être allumées pour que celle-ci sorte."
              {...champ('dependances')}
            />
            {montrerReponses && (
              <Champ libelle="Réponses requises" aide="Leurs numéros. Leurs mots doivent être validés." {...champ('reponsesRequises')} />
            )}
          </Repli>

          <Repli icone="rappel" titre="Suivi" ouvert={ouvert('supports', 'rappelLe', 'signal', 'risque')}>
            <Champ
              libelle="Supports"
              aide={`Séparés par des virgules.${supports.length ? ` Déjà utilisés : ${supports.join(', ')}.` : ''}`}
              {...champ('supports')}
            />
            <Champ libelle="Rappel prévu" type="date" aide="Un simple rappel. Rien ne s’allumera tout seul." {...champ('rappelLe')} />
            <Champ libelle="Signal" {...champ('signal')} />
            {montrerRisque && <ZoneTexte libelle="Risque" rows={3} {...champ('risque')} />}
          </Repli>
        </Repli>
      </div>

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
      <div className={s.envoi}>
        {etat.confirmer ? (
          <>
            <BoutonEnvoi grand name="confirme" value="oui" disabled={enCours} className={s.avecScript}>
              Oui, remplacer dans l’export
            </BoutonEnvoi>
            <noscript>
              <Bouton grand type="submit" name="confirme" value="oui">
                Oui, remplacer dans l’export
              </Bouton>
            </noscript>
          </>
        ) : (
          <>
            <BoutonEnvoi grand disabled={enCours} className={s.avecScript}>{envoyerEcrit}</BoutonEnvoi>
            <noscript>
              <Bouton grand type="submit">{envoyerEcrit}</Bouton>
            </noscript>
          </>
        )}
        <LienBouton variante="discret" grand href={annuler}>
          Annuler
        </LienBouton>
      </div>
    </form>
  );
}
