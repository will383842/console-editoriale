import {
  NIVEAUX, dependantsAllumes, peutChangerNiveau, statut, versionEnAttente, versionValidee, type Blocage,
} from '@console/noyau';
import type { Metadata } from 'next';
import Link from 'next/link';
import { notFound } from 'next/navigation';
import { LienBouton } from '@/composants/Bouton';
import { Champ } from '@/composants/Champ';
import { EtiquetteStatut } from '@/composants/Etiquette';
import { Message } from '@/composants/Message';
import { Pagination } from '@/composants/Pagination';
import { lireFiche } from '@/serveur/fiches';
import { lireJournal } from '@/serveur/journal';
import { exigerSession } from '@/serveur/next';
import { listerTypes } from '@/serveur/reglages';
import { EQUIPE } from '@/serveur/roles';
import { listerUsages } from '@/serveur/usages';
import {
  allumerFiche, archiverFiche, changerLeNiveau, confirmerUnePremiereFois, desarchiverFiche, eteindreFiche, partagerFiche,
  programmerRappel, reprendreVersion, validerMots,
} from '../actions';
import { Apercu, CeQuEteindreNeRetirePas, Defilant } from '../Apercu';
import s from '../fiches.module.css';
import { Geste } from '../Geste';
import { apercuPublic, contexte, estRetenue, raisons, reviendraientSiDesarchivee } from '../regles';
import {
  NIVEAUX_ECRITS, PHRASE_REMPLACEMENT, PUBLICS_ECRITS, RAPPEL_SITE, gesteEcrit, jourEcrit, momentEcrit,
} from '../textes';

export const metadata: Metadata = { title: 'Fiche' };

const FAITS: Record<string, string> = {
  ajoutee: 'Fiche ajoutée. Elle est en réserve : rien n’est sorti.',
  modifiee: 'Changements enregistrés.',
  validee: 'Mots validés.',
  allumee: 'Fiche allumée.',
  confirmee: 'Première confirmation faite. Revenez un autre jour, dans les 7 jours, pour allumer.',
  eteinte: `Fiche éteinte. ${RAPPEL_SITE}`,
  niveau: 'Niveau changé.',
  rappel: 'Rappel enregistré.',
  reprise: 'Ancien texte repris. Il attend votre validation.',
  archivee: 'Fiche archivée.',
  desarchivee: 'Fiche désarchivée. Elle est éteinte.',
  partage: 'Partage mis à jour.',
};

const adresse = (numero: string) => `/fiches/${encodeURIComponent(numero)}`;

function Raisons({ liste }: { liste: Blocage[] }) {
  return (
    <ul className={s.raisons}>
      {liste.map((b, i) => (
        <li key={i}>
          {b.message}
          {b.fiches?.map((n) => (
            <span key={n}>
              {' '}
              <Link href={adresse(n)}>{n}</Link>
            </span>
          ))}
          {b.jusquAu && ` Possible à partir du ${jourEcrit(b.jusquAu)}.`}
        </li>
      ))}
    </ul>
  );
}

export default async function Page({
  params,
  searchParams,
}: {
  params: Promise<{ numero: string }>;
  searchParams: Promise<{ fait?: string; histoire?: string }>;
}) {
  const lecture = await exigerSession(EQUIPE);
  const lue = lireFiche(lecture, (await params).numero);
  if (!lue) notFound();
  const { fait, histoire } = await searchParams;
  const f = lue.fiche;
  const { role } = lecture.session.compte;
  const proprietaire = role === 'proprietaire';
  const maintenant = new Date().toISOString();
  const ctx = contexte(lecture.db, role, maintenant);
  const bloque = raisons(f, ctx);
  const archivee = f.archiveeLe !== null;
  const retenue = estRetenue(f, ctx.fiches, maintenant);
  const validee = versionValidee(f);
  const attente = versionEnAttente(f);
  const apercu = apercuPublic(f, maintenant);
  const types = listerTypes(lecture.db);
  const type = types.find((t) => t.code === f.type)?.nom ?? f.type;
  const dependants = dependantsAllumes(f.numero, ctx.fiches).filter((n) => lireFiche(lecture, n));
  const aNettoyer = listerUsages(lecture, { fiche: f.numero, parPage: 100 }).elements.filter((u) => !u.retireLe);
  const journal = lireJournal(lecture, { cible: f.numero, page: Number(histoire) || 1, parPage: 10 });
  const reviendraient = archivee && proprietaire ? reviendraientSiDesarchivee(f, ctx) : [];
  const base: [string, string][] = [['numero', f.numero], ['revision', String(lue.revision)]];
  const cle = (nom: string) => `${nom}-${lue.revision}`;

  const peutValider = proprietaire && !archivee && attente !== null;
  const peutAllumer = proprietaire && !f.allumee && f.niveau !== 'jamais' && bloque.length === 0;
  const premiere = proprietaire && !f.allumee && bloque.some((b) => b.code === 'premiere_confirmation');
  // Confirmer ne sert à rien tant que la fiche est retenue par autre chose : le délai de 7 jours courrait pour rien.
  const aConfirmer = premiere && bloque.length === 1;
  const gestePrincipal = peutValider ? 'valider' : peutAllumer ? 'allumer' : aConfirmer ? 'confirmer' : 'modifier';

  const rubriques: [string, string | null][] = [
    ['Titre public', f.titrePublic],
    ['Résumé', f.resume],
    ['Source', f.source],
    ['Auteur', f.auteur],
    ['Date de l’événement', f.dateEvenement && jourEcrit(f.dateEvenement)],
    ['Lien', f.lien],
    ['Publics', f.publics.map((p) => PUBLICS_ECRITS[p]).join(', ')],
    ['Étiquettes', f.etiquettes.join(', ')],
    ['Supports', f.supports.join(', ')],
    ['Contenu de tiers', f.droits.contenuDeTiers ? 'Oui' : null],
    ['Titulaire des droits', f.droits.titulaire],
    ['Usage permis', f.droits.usagePermis],
    ['Pièce des droits', f.droits.piece],
    ['Fin des droits', f.droits.finLe && jourEcrit(f.droits.finLe)],
    ['Personnes citées', f.personnes.map((p) => `${p.nom} (${p.accordEcrit ? 'accord reçu' : 'sans accord'})`).join(', ')],
    ['Fiches nécessaires', f.dependances.join(', ')],
    ['Réponses requises', f.reponsesRequises.join(', ')],
    ['Signal', f.signal],
    ['Risque', f.risque],
  ];
  const remplies = rubriques.filter(([, valeur]) => valeur);

  return (
    <>
      <p>
        <Link className={s.liens} href="/bibliotheque">
          Retour aux fiches
        </Link>
      </p>
      <div>
        <h1>{f.titre}</h1>
        <p className={s.doux}>
          {f.numero} · {type} · Niveau : {NIVEAUX_ECRITS[f.niveau].toLowerCase()}
        </p>
      </div>
      {fait && FAITS[fait] && <Message ton="succes">{FAITS[fait]}</Message>}

      <section className={s.carte} aria-labelledby="etat">
        <div className="rangee">
          <h2 id="etat">
            {archivee
              ? 'Archivée'
              : f.allumee
                ? retenue
                  ? 'Allumée, mais retenue'
                  : 'Allumée'
                : bloque.length > 0
                  ? 'Pas allumée'
                  : 'Prête à allumer'}
          </h2>
          {!f.allumee && !archivee && <EtiquetteStatut statut={statut(f)} />}
        </div>
        {archivee && <p>Archivée le {momentEcrit(f.archiveeLe!)}. Elle n’apparaît plus dans les listes.</p>}
        {archivee && proprietaire && (
          <Geste
            key={cle('desarchiver')}
            action={desarchiverFiche}
            champs={base}
            libelle="Désarchiver"
            confirmation={{
              titre: 'Désarchiver cette fiche ?',
              confirmer: 'Oui, désarchiver',
              contenu: (
                <>
                  <p>Elle revient dans les listes, éteinte. Elle ne se rallume pas.</p>
                  {reviendraient.length > 0 && (
                    <p>
                      <strong>Attention :</strong> des fiches allumées, retenues à cause d’elle, sortiraient de nouveau dans
                      l’export : {reviendraient.join(', ')}. Éteignez-les d’abord si vous ne le voulez pas.
                    </p>
                  )}
                </>
              ),
            }}
          />
        )}
        {!archivee && f.allumee && !retenue && (
          <p>
            Ses mots validés sortent dans l’export{f.allumeeLe ? ` depuis le ${momentEcrit(f.allumeeLe)}` : ''}.
          </p>
        )}
        {!archivee && f.allumee && retenue && (
          <>
            <p>Elle ne sort pas dans l’export pour le moment. {RAPPEL_SITE}</p>
            {bloque.length > 0 ? <Raisons liste={bloque} /> : <p>La raison n’est visible que par le propriétaire.</p>}
          </>
        )}
        {!archivee && !f.allumee && bloque.length > 0 && (
          <>
            <p>Ce qui bloque :</p>
            <Raisons liste={bloque} />
            {premiere && !aConfirmer && <p>Réglez d’abord les autres raisons. La première confirmation viendra ensuite.</p>}
          </>
        )}
        {!archivee && !f.allumee && bloque.length === 0 && <p>Rien ne bloque. Rien ne sort tant que vous n’allumez pas.</p>}
        {peutValider && (
          <p>
            <a className={s.liens} href="#attente">
              Étape suivante : relire le texte en attente, puis valider les mots.
            </a>
          </p>
        )}
        {!archivee && (
          <div className="rangee">
            {peutAllumer && apercu && (
              <Geste
                key={cle('allumer')}
                action={allumerFiche}
                champs={base}
                libelle="Allumer"
                variante={gestePrincipal === 'allumer' ? 'principal' : 'secondaire'}
                confirmation={{
                  titre: f.niveau === 'plus_tard' ? 'Seconde confirmation : allumer ?' : 'Allumer cette fiche ?',
                  confirmer: 'Oui, allumer',
                  contenu: (
                    <Defilant>
                      <p>Voici exactement ce qui sortira :</p>
                      <Apercu element={apercu} type={type} />
                      <CeQuEteindreNeRetirePas />
                    </Defilant>
                  ),
                }}
              />
            )}
            {aConfirmer && (
              <Geste
                key={cle('confirmer')}
                action={confirmerUnePremiereFois}
                champs={base}
                libelle="Confirmer une première fois"
                variante={gestePrincipal === 'confirmer' ? 'principal' : 'secondaire'}
              />
            )}
            {proprietaire && f.allumee && (
              <Geste key={cle('eteindre')} action={eteindreFiche} champs={[['numero', f.numero]]} libelle="Éteindre" variante="danger" />
            )}
            <LienBouton variante={gestePrincipal === 'modifier' ? 'principal' : 'secondaire'} href={`${adresse(f.numero)}/modifier`}>
              Modifier la fiche
            </LienBouton>
          </div>
        )}
        {f.allumee && dependants.length > 0 && (
          <p className={s.doux}>Des fiches allumées dépendent d’elle : {dependants.join(', ')}.</p>
        )}
      </section>

      {!f.allumee && f.eteinteLe && (aNettoyer.length > 0 || dependants.length > 0) && (
        <section className={s.carte} aria-labelledby="nettoyer">
          <h2 id="nettoyer">À nettoyer</h2>
          {aNettoyer.length > 0 && (
            <>
              <p>Ces mots sont sortis ici. Retirez-les à la main.</p>
              <ul className={s.raisons}>
                {aNettoyer.map((u) => (
                  <li key={u.id}>
                    {u.support}, le {jourEcrit(u.sortiLe)}
                    {u.lien && (
                      <>
                        {' : '}
                        <a href={u.lien} rel="noreferrer noopener" target="_blank">
                          {u.lien}
                        </a>
                      </>
                    )}
                    {u.tiersNonMaitrise && ' (chez un tiers, non maîtrisé)'}
                  </li>
                ))}
              </ul>
            </>
          )}
          {dependants.length > 0 && (
            <>
              <p>Ces fiches allumées dépendent d’elle. Elles ne sortent plus tant qu’elle est éteinte.</p>
              <ul className={s.raisons}>
                {dependants.map((n) => (
                  <li key={n}>
                    <Link href={adresse(n)}>{n}</Link>
                  </li>
                ))}
              </ul>
            </>
          )}
        </section>
      )}

      <div className={s.cote}>
        <section className={s.carte} aria-labelledby="valide">
          <h2 id="valide">Texte public validé</h2>
          {validee ? (
            <>
              <p className={s.doux}>
                Version {validee.numero}, validée le {momentEcrit(validee.valideeLe!)}
              </p>
              <p className={s.mots}>{validee.textePublic}</p>
            </>
          ) : (
            <p>Aucun texte validé.</p>
          )}
        </section>
        {attente && (
          <section className={s.carte} id="attente" aria-labelledby="titre-attente">
            <h2 id="titre-attente">Texte en attente</h2>
            <p className={s.doux}>
              Version {attente.numero}, écrite le {momentEcrit(attente.creeeLe)}
            </p>
            <p className={s.mots}>{attente.textePublic}</p>
            {peutValider && (
              <Geste
                key={cle('valider')}
                action={validerMots}
                champs={[...base, ['version', String(attente.numero)], ...(f.allumee ? [['confirme', 'oui'] as [string, string]] : [])]}
                libelle="Valider les mots"
                variante="principal"
                confirmation={
                  f.allumee
                    ? { titre: 'Remplacer les mots publics ?', confirmer: 'Oui, valider', contenu: <p>{PHRASE_REMPLACEMENT}</p> }
                    : undefined
                }
              />
            )}
          </section>
        )}
      </div>

      {remplies.length > 0 && (
        <section className={s.carte} aria-labelledby="rubriques">
          <h2 id="rubriques">La fiche</h2>
          <dl className={s.details}>
            {remplies
              .map(([nom, valeur]) => (
                <div key={nom} className={s.contents}>
                  <dt>{nom}</dt>
                  <dd>{valeur}</dd>
                </div>
              ))}
          </dl>
        </section>
      )}

      {!archivee && (
        <details className={s.repli}>
          <summary>{proprietaire ? 'Niveau, rappel, partage, archive' : 'Rappel'}</summary>
          <div className={s.dedans}>
            {proprietaire && (
              <>
                <h3 className={s.titre}>Niveau : {NIVEAUX_ECRITS[f.niveau].toLowerCase()}</h3>
                <div className="rangee">
                  {NIVEAUX.filter((n) => n !== f.niveau).map((n) => {
                    const permis = peutChangerNiveau(f, n, role);
                    if (permis.ok) {
                      return (
                        <Geste
                          key={cle(n)}
                          action={changerLeNiveau}
                          champs={[...base, ['niveau', n]]}
                          libelle={`Passer à « ${NIVEAUX_ECRITS[n].toLowerCase()} »`}
                        />
                      );
                    }
                    // Le voisin refusé explique pourquoi ; les autres niveaux sont à plus d'un cran.
                    return permis.blocages[0]?.code === 'niveau_non_voisin' ? null : (
                      <p key={n} className={s.doux}>
                        {permis.blocages[0]?.message}
                      </p>
                    );
                  })}
                </div>
              </>
            )}
            <Geste key={cle('rappel')} action={programmerRappel} champs={base} libelle="Enregistrer le rappel">
              <Champ
                libelle="Me le rappeler le"
                aide="Un simple rappel. Rien ne s’allumera tout seul."
                type="date"
                name="rappelLe"
                defaultValue={f.rappelLe ?? ''}
              />
            </Geste>
            {proprietaire && (
              <>
                <p>{f.partageeAvecAssistant ? 'Partagée avec l’assistant.' : 'Pas partagée exprès avec l’assistant.'}</p>
                <Geste
                  key={cle('partage')}
                  action={partagerFiche}
                  champs={[...base, ['partager', f.partageeAvecAssistant ? 'non' : 'oui']]}
                  libelle={f.partageeAvecAssistant ? 'Ne plus partager' : 'Partager avec l’assistant'}
                />
                {f.allumee ? (
                  <p className={s.doux}>Éteignez la fiche avant de l’archiver.</p>
                ) : (
                  <Geste
                    key={cle('archiver')}
                    action={archiverFiche}
                    champs={base}
                    libelle="Archiver"
                    confirmation={{
                      titre: 'Archiver cette fiche ?',
                      confirmer: 'Oui, archiver',
                      contenu: <p>Elle quittera les listes. Rien n’est supprimé.</p>,
                    }}
                  />
                )}
              </>
            )}
          </div>
        </details>
      )}

      <details className={s.repli}>
        <summary>Versions du texte ({f.versions.length})</summary>
        <div className={s.dedans}>
          {f.versions.length === 0 && <p>Pas encore de texte.</p>}
          <ul className={s.liste}>
            {[...f.versions].reverse().map((v, i) => (
              <li key={v.numero}>
                <div className={s.grandit}>
                  <strong>Version {v.numero}</strong>{' '}
                  <span className={s.doux}>
                    {momentEcrit(v.creeeLe)} · {v.valideeLe ? 'validée' : 'non validée'}
                  </span>
                  <p className={s.mots}>{v.textePublic}</p>
                </div>
                {i > 0 && !archivee && (
                  <Geste
                    key={cle(`v${v.numero}`)}
                    action={reprendreVersion}
                    champs={[...base, ['version', String(v.numero)]]}
                    libelle={`Reprendre la version ${v.numero}`}
                  />
                )}
              </li>
            ))}
          </ul>
        </div>
      </details>

      <details className={s.repli} open={histoire !== undefined || undefined}>
        <summary>Historique</summary>
        <div className={s.dedans}>
          {journal.total === 0 && <p>Rien à montrer pour le moment.</p>}
          <ul className={s.liste}>
            {journal.elements.map((l) => (
              <li key={l.id}>
                <span>{gesteEcrit(l.action)}</span>
                <span className={s.doux}>
                  {momentEcrit(l.le)} · {l.auteur}
                </span>
              </li>
            ))}
          </ul>
          <Pagination page={journal.page} pages={journal.pages} adresse={(n) => `${adresse(f.numero)}?histoire=${n}`} />
        </div>
      </details>
    </>
  );
}
