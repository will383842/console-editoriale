import {
  NIVEAUX, dependantsAllumes, peutChangerNiveau, statut, versionEnAttente, versionValidee, type Blocage,
} from '@console/noyau';
import type { Metadata } from 'next';
import Link from 'next/link';
import { notFound } from 'next/navigation';
import { LienBouton } from '@/composants/Bouton';
import { Champ } from '@/composants/Champ';
import { EtiquetteStatut } from '@/composants/Etiquette';
import { Icone, type NomIcone } from '@/composants/Icone';
import { IconeType } from '@/composants/IconeType';
import { Message } from '@/composants/Message';
import { Pagination } from '@/composants/Pagination';
import { lireFiche } from '@/serveur/fiches';
import { tailles } from '@/serveur/images';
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
import { ImageFiche, adresseImage } from '../Image';
import { Chemin, Lecture, Repli, type Etape } from '../Lecture';
import { apercuPublic, contexte, estRetenue, raisons, reviendraientSiDesarchivee } from '../regles';
import {
  NIVEAUX_CLAIRS, NIVEAUX_ECRITS, PHRASE_REMPLACEMENT, PUBLICS_ECRITS, RAPPEL_SITE, gesteEcrit, jourEcrit, momentEcrit,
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
  // Les images des versions : leur place est réservée à l'écran.
  const mesures = tailles(lecture.db, f.versions.map((v) => v.image));
  const desImages = Boolean(validee?.image || attente?.image);
  const imageChange = Boolean(attente) && (attente?.image ?? null) !== (validee?.image ?? null);
  const imageDe = (v: typeof validee, publique = false) => {
    const taille = v?.image ? mesures.get(v.image) : undefined;
    if (!v?.image || !taille) {
      // Une version sans image, à côté d'une qui en a : il faut le voir.
      return desImages ? <p className={s.doux}>Aucune image dans cette version.</p> : null;
    }
    return (
      <ImageFiche
        image={{ empreinte: v.image, ...taille, alt: f.titrePublic || f.titre }}
        telecharger={f.numero}
        note={publique ? 'L’image ne part pas dans l’export public.' : undefined}
      />
    );
  };
  const base: [string, string][] = [['numero', f.numero], ['revision', String(lue.revision)]];
  const cle = (nom: string) => `${nom}-${lue.revision}`;

  const peutValider = proprietaire && !archivee && attente !== null;
  const peutAllumer = proprietaire && !f.allumee && f.niveau !== 'jamais' && bloque.length === 0;
  const premiere = proprietaire && !f.allumee && bloque.some((b) => b.code === 'premiere_confirmation');
  // Confirmer ne sert à rien tant que la fiche est retenue par autre chose : le délai de 7 jours courrait pour rien.
  const aConfirmer = premiere && bloque.length === 1;
  const gestePrincipal = peutValider ? 'valider' : peutAllumer ? 'allumer' : aConfirmer ? 'confirmer' : 'modifier';

  // Le titre public et le texte sont montrés à part : ici, le reste, et seulement s'il est rempli.
  // Quand il ne manque que du temps, rien n'est à corriger : « Modifier » ne se met pas en avant.
  const attendre = bloque.length > 0 && bloque.every((b) => b.jusquAu !== undefined);
  const enAvant = gestePrincipal === 'modifier' && !f.allumee && !attendre;
  const rubriques: [string, string | null][] = [
    ['Résumé pour vous', f.resume],
    ['Titre public', f.titrePublic],
    ['Pour qui', f.publics.map((p) => PUBLICS_ECRITS[p]).join(', ')],
    ['Supports', f.supports.join(', ')],
    ['Étiquettes', f.etiquettes.join(', ')],
    ['Source', f.source],
    ['Rappel', f.rappelLe && jourEcrit(f.rappelLe)],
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
    // Sans texte, l'aperçu ne les montre pas : elles gardent leur place ici.
    ...(f.versions.length === 0
      ? ([
          ['Auteur', f.auteur],
          ['Date de l’événement', f.dateEvenement && jourEcrit(f.dateEvenement)],
          ['Lien', f.lien],
        ] as [string, string | null][])
      : []),
  ];
  const remplies = rubriques.filter(([, valeur]) => valeur);

  const etat: { titre: string; icone: NomIcone; ton: string } = archivee
    ? { titre: 'Archivée', icone: 'archive', ton: 'archive' }
    : f.allumee
      ? retenue
        ? { titre: 'Allumée, mais retenue', icone: 'retenue', ton: 'retenue' }
        : { titre: 'Allumée', icone: 'allume', ton: 'allumee' }
      : bloque.length > 0
        ? { titre: 'Pas allumée', icone: 'eteint', ton: 'eteinte' }
        : { titre: 'Prête à allumer', icone: 'pret', ton: 'prete' };
  const sansTexte = f.versions.length === 0;
  const etapes: { nom: string; icone: NomIcone; etat: Etape }[] = [
    { nom: 'Écrite', icone: 'modifier', etat: sansTexte ? 'en_cours' : 'faite' },
    { nom: 'Validée', icone: 'a_valider', etat: attente ? 'en_cours' : validee ? 'faite' : 'a_venir' },
    {
      nom: 'Allumée',
      icone: f.niveau === 'jamais' ? 'jamais' : 'allume',
      etat: f.allumee ? (retenue ? 'arretee' : 'faite') : f.niveau === 'jamais' ? 'arretee' : validee && !attente ? 'en_cours' : 'a_venir',
    },
  ];

  return (
    <>
      <LienBouton variante="discret" icone="retour" href="/bibliotheque" className={s.retour}>
        Retour aux fiches
      </LienBouton>
      <header className={s.entete}>
        <IconeType type={f.type} taille="l" />
        <div>
          <h1 data-long={f.titre.length > 120 || undefined}>{f.titre}</h1>
          <p>
            <span>{type}</span>
            <span>
              <Icone nom={f.niveau} taille={16} />
              {NIVEAUX_CLAIRS[f.niveau].mots}
            </span>
            <span>{f.numero}</span>
          </p>
        </div>
      </header>
      {fait && FAITS[fait] && <Message ton="succes">{FAITS[fait]}</Message>}

      <div className={s.vue}>
        <div className={s.cote}>
          <section className={s.etat} aria-labelledby="etat" data-ton={etat.ton}>
            <div className={s.bandeau}>
              <Icone nom={etat.icone} taille={26} />
              <h2 id="etat">{etat.titre}</h2>
              {!f.allumee && !archivee && <EtiquetteStatut statut={statut(f)} />}
            </div>
            {!archivee && <Chemin etapes={etapes} />}
            {archivee && <p>Depuis le {momentEcrit(f.archiveeLe!)}. Elle n’apparaît plus dans les listes.</p>}
            {!archivee && f.allumee && !retenue && (
              <p>Ses mots validés sont publics{f.allumeeLe ? ` depuis le ${momentEcrit(f.allumeeLe)}` : ''}.</p>
            )}
            {!archivee && f.allumee && retenue && (
              <>
                <p>Elle ne sort plus pour le moment. {RAPPEL_SITE}</p>
                {bloque.length > 0 ? <Raisons liste={bloque} /> : <p>La raison n’est visible que par le propriétaire.</p>}
              </>
            )}
            {!archivee && !f.allumee && bloque.length > 0 && (
              <>
                <h3>Ce qui bloque</h3>
                <Raisons liste={bloque} />
                {premiere && !aConfirmer && <p>Réglez d’abord les autres raisons. La première confirmation viendra ensuite.</p>}
              </>
            )}
            {!archivee && !f.allumee && bloque.length === 0 && <p>Rien ne bloque. Rien ne sort sans votre geste.</p>}
            {f.allumee && dependants.length > 0 && (
              <p className={s.doux}>Des fiches allumées dépendent d’elle : {dependants.join(', ')}.</p>
            )}
          </section>

          {!f.allumee && f.eteinteLe && (aNettoyer.length > 0 || dependants.length > 0) && (
            <section className={s.nettoyer} aria-labelledby="nettoyer">
              <h2 id="nettoyer">
                <Icone nom="alerte" />À nettoyer
              </h2>
              {aNettoyer.length > 0 && (
                <>
                  <p>Ces mots sont encore ici. Retirez-les à la main.</p>
                  <ul className={s.raisons}>
                    {aNettoyer.map((u) => (
                      <li key={u.id}>
                        <strong>{u.support}</strong>, le {jourEcrit(u.sortiLe)}
                        {u.tiersNonMaitrise && ' (chez un tiers, non maîtrisé)'}
                        {u.lien && (
                          <a href={u.lien} rel="noreferrer noopener" target="_blank">
                            {u.lien}
                          </a>
                        )}
                      </li>
                    ))}
                  </ul>
                </>
              )}
              {dependants.length > 0 && (
                <>
                  <p>Ces fiches allumées dépendent d’elle. Elles ne sortent plus.</p>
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

          <div className={s.gestes}>
            {archivee && proprietaire && (
              <Geste
                key={cle('desarchiver')}
                action={desarchiverFiche}
                champs={base}
                libelle="Désarchiver"
                icone="restaurer"
                confirmation={{
                  titre: 'Désarchiver cette fiche ?',
                  confirmer: 'Oui, désarchiver',
                  contenu: (
                    <>
                      <p>Elle revient dans les listes, éteinte. Elle ne se rallume pas.</p>
                      {reviendraient.length > 0 && (
                        <p>
                          <strong>Attention :</strong> des fiches allumées, retenues à cause d’elle, sortiraient de nouveau
                          dans l’export : {reviendraient.join(', ')}. Éteignez-les d’abord si vous ne le voulez pas.
                        </p>
                      )}
                    </>
                  ),
                }}
              />
            )}
            {peutValider && (
              <Geste
                key={cle('valider')}
                action={validerMots}
                champs={[...base, ['version', String(attente.numero)], ...(f.allumee ? [['confirme', 'oui'] as [string, string]] : [])]}
                libelle={desImages ? 'Valider les mots et l’image' : 'Valider les mots'}
                variante="principal"
                icone="coche"
                grand
                confirmation={
                  f.allumee
                    ? {
                        titre: 'Remplacer les mots publics ?',
                        confirmer: 'Oui, valider',
                        contenu: (
                          <>
                            <p>{PHRASE_REMPLACEMENT}</p>
                            {imageChange && <p>L’image change aussi pour vos sorties. Elle ne part pas dans l’export public.</p>}
                          </>
                        ),
                      }
                    : undefined
                }
              />
            )}
            {!archivee && peutAllumer && apercu && (
              <Geste
                key={cle('allumer')}
                action={allumerFiche}
                champs={base}
                libelle="Allumer"
                icone="allume"
                grand={gestePrincipal === 'allumer'}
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
            {!archivee && aConfirmer && (
              <Geste
                key={cle('confirmer')}
                action={confirmerUnePremiereFois}
                champs={base}
                libelle="Confirmer une première fois"
                icone="plus_tard"
                grand={gestePrincipal === 'confirmer'}
                variante={gestePrincipal === 'confirmer' ? 'principal' : 'secondaire'}
              />
            )}
            {proprietaire && f.allumee && (
              <Geste
                key={cle('eteindre')}
                action={eteindreFiche}
                champs={[['numero', f.numero]]}
                libelle="Éteindre"
                icone="eteindre"
                grand={gestePrincipal !== 'valider'}
                variante="danger"
              />
            )}
            {!archivee && (
              <LienBouton
                variante={enAvant ? 'principal' : 'secondaire'}
                grand={enAvant}
                icone="modifier"
                href={`${adresse(f.numero)}/modifier`}
              >
                {sansTexte ? 'Écrire le texte' : 'Modifier la fiche'}
              </LienBouton>
            )}
          </div>
        </div>

        <div className={s.principal}>
          {attente && (
            <Lecture
              id="attente"
              ton="attente"
              icone="a_valider"
              repere={attente.image ? 'Texte et image en attente' : 'Texte en attente'}
              image={imageDe(attente)}
              detail={`Écrit le ${momentEcrit(attente.creeeLe)}. Personne ne le voit encore.`}
              fiche={f}
              texte={attente.textePublic}
            />
          )}
          {validee && (
            <Lecture
              id="valide"
              ton={f.allumee && !retenue ? 'public' : 'valide'}
              icone={f.allumee && !retenue ? 'allume' : 'pret'}
              repere={f.allumee && !retenue ? 'Ce que tout le monde peut lire' : validee.image ? 'Texte et image validés' : 'Texte validé'}
              image={imageDe(validee, f.allumee && !retenue)}
              detail={`Validé le ${momentEcrit(validee.valideeLe!)}.`}
              fiche={f}
              texte={validee.textePublic}
            />
          )}
          {sansTexte && (
            <section className={s.sansTexte}>
              <Icone nom="modifier" taille={30} />
              <h2>Pas encore de texte</h2>
              <p>Écrivez les mots exacts que les autres liront.</p>
            </section>
          )}

          {remplies.length > 0 && (
            <section className={s.carte} aria-labelledby="rubriques">
              <h2 id="rubriques">La fiche</h2>
              <dl className={s.rubriques}>
                {remplies.map(([nom, valeur]) => (
                  <div key={nom} data-large={valeur!.length > 60 || undefined}>
                    <dt>{nom}</dt>
                    <dd>{valeur}</dd>
                  </div>
                ))}
              </dl>
            </section>
          )}

          <div className={s.replis}>
            {!archivee && (
              <Repli icone="reglages" titre={proprietaire ? 'Niveau, rappel, partage, archive' : 'Rappel'}>
                {proprietaire && (
                  <section>
                    <h3>Niveau : {NIVEAUX_ECRITS[f.niveau].toLowerCase()}</h3>
                    <p className={s.doux}>
                      {NIVEAUX_CLAIRS[f.niveau].mots}. {NIVEAUX_CLAIRS[f.niveau].explication}
                    </p>
                    <ol className={s.crans} aria-hidden="true">
                      {NIVEAUX.map((n) => (
                        <li key={n} data-ici={n === f.niveau || undefined}>
                          <Icone nom={n} taille={18} />
                          {NIVEAUX_CLAIRS[n].mots}
                        </li>
                      ))}
                    </ol>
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
                  </section>
                )}
                <section>
                  <Geste key={cle('rappel')} action={programmerRappel} champs={base} libelle="Enregistrer le rappel" icone="rappel">
                    <Champ
                      libelle="Me le rappeler le"
                      aide="Un simple rappel. Rien ne s’allumera tout seul."
                      type="date"
                      name="rappelLe"
                      defaultValue={f.rappelLe ?? ''}
                    />
                  </Geste>
                </section>
                {proprietaire && (
                  <>
                    <section>
                      <p>{f.partageeAvecAssistant ? 'Partagée avec l’assistant.' : 'Pas partagée exprès avec l’assistant.'}</p>
                      <Geste
                        key={cle('partage')}
                        action={partagerFiche}
                        champs={[...base, ['partager', f.partageeAvecAssistant ? 'non' : 'oui']]}
                        libelle={f.partageeAvecAssistant ? 'Ne plus partager' : 'Partager avec l’assistant'}
                        icone="equipe"
                      />
                    </section>
                    <section>
                      {f.allumee ? (
                        <p className={s.doux}>Éteignez la fiche avant de l’archiver.</p>
                      ) : (
                        <Geste
                          key={cle('archiver')}
                          action={archiverFiche}
                          champs={base}
                          libelle="Archiver"
                          icone="archive"
                          confirmation={{
                            titre: 'Archiver cette fiche ?',
                            confirmer: 'Oui, archiver',
                            contenu: <p>Elle quittera les listes. Rien n’est supprimé.</p>,
                          }}
                        />
                      )}
                    </section>
                  </>
                )}
              </Repli>
            )}

            <Repli icone="versions" titre={`Versions du texte${f.versions.some((v) => v.image) ? ' et de l’image' : ''} (${f.versions.length})`}>
              {f.versions.length === 0 && <p>Pas encore de texte.</p>}
              <ul className={s.liste}>
                {[...f.versions].reverse().map((v, i) => (
                  <li key={v.numero}>
                    <div className={s.grandit}>
                      <strong>Version {v.numero}</strong>{' '}
                      <span className={s.doux}>
                        {momentEcrit(v.creeeLe)} · {v.valideeLe ? 'validée' : 'non validée'}
                      </span>
                      {v.image && mesures.has(v.image) && (
                        /* eslint-disable-next-line @next/next/no-img-element */
                        <img
                          className={s.miniature} src={adresseImage(v.image, true)} alt={`Image de la version ${v.numero}`}
                          width={mesures.get(v.image)!.largeur} height={mesures.get(v.image)!.hauteur} loading="lazy"
                        />
                      )}
                      <p className={s.motsCourts}>{v.textePublic || (v.image ? 'Image seule, sans texte.' : '')}</p>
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
            </Repli>

            <Repli icone="historique" titre="Historique" ouvert={histoire !== undefined}>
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
            </Repli>
          </div>
        </div>
      </div>
    </>
  );
}
