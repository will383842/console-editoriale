import type { Metadata } from 'next';
import Link from 'next/link';
import { redirect } from 'next/navigation';
import type { ReactNode } from 'react';
import { LienBouton } from '@/composants/Bouton';
import { EtatVide } from '@/composants/EtatVide';
import { Etiquette, STATUTS } from '@/composants/Etiquette';
import { Icone, iconeType, type NomIcone } from '@/composants/Icone';
import { Pagination } from '@/composants/Pagination';
import { base, exigerSession, sessionCourante } from '@/serveur/next';
import { EQUIPE } from '@/serveur/roles';
import { listerSauvegardes } from '@/serveur/sauvegarde';
import s from './aujourdhui.module.css';
import { RAPPEL_SITE } from './fiches/textes';
import { dateFr, momentFr, premier } from './usages/format';
import { LienFiche } from './usages/Lignes';
import {
  LIGNES_PAR_BLOC, LIGNES_PAR_PAGE, lireAujourdhui, type LigneDatee, type LigneFiche, type LigneRetenue,
} from './usages/lecture';
import u from './usages/suivi.module.css';

export const metadata: Metadata = { title: 'Aujourd’hui' };

type Aujourdhui = ReturnType<typeof lireAujourdhui>;

/** La seule chose à faire maintenant. La première qui s'applique l'emporte. */
interface Geste {
  icone: NomIcone;
  titre: string;
  detail: string;
  bouton: string;
  vers: string;
  /** La fiche nommée ici ne revient pas dans les listes. */
  numero?: string;
}
const fiche = (l: LigneFiche) => ({ vers: `/fiches/${encodeURIComponent(l.numero)}`, icone: iconeType(l.type), numero: l.numero });

function prochainGeste(a: Aujourdhui, proprietaire: boolean): Geste {
  const enLigne = a.eteintesEnLigne.length;
  if (enLigne > 0) {
    return {
      icone: 'usages',
      titre: enLigne > 1 ? `${enLigne} fiches éteintes sont encore en ligne` : 'Une fiche éteinte est encore en ligne',
      detail: 'Retirez le texte, puis notez-le ici.',
      bouton: 'Voir ce qui est à retirer',
      vers: '/usages',
    };
  }
  const retenue = a.retenues[0];
  if (retenue) {
    return { ...fiche(retenue), numero: undefined, titre: retenue.titre, detail: 'Allumée, mais elle ne sort plus.', bouton: 'Voir ce qui bloque' };
  }
  const aLire = a.aValider[0];
  if (proprietaire && aLire) {
    return { ...fiche(aLire), titre: aLire.titre, detail: 'Ce texte attend votre oui.', bouton: 'Relire ce texte' };
  }
  const rappel = a.rappels[0];
  if (rappel) {
    return { ...fiche(rappel), titre: rappel.titre, detail: `Vous vouliez y revenir le ${dateFr(rappel.le)}.`, bouton: 'Ouvrir la fiche' };
  }
  if (a.aAllumer) {
    return { ...fiche(a.aAllumer), titre: a.aAllumer.titre, detail: 'Elle est prête. Rien ne bloque.', bouton: 'Voir et allumer' };
  }
  if (a.parStatut.allume > 0) {
    return { icone: 'sorties', titre: 'Faites vivre ce qui est allumé', detail: 'Copiez un texte validé, prêt à publier.', bouton: 'Préparer une sortie', vers: '/sorties' };
  }
  if (a.aEcrire) {
    const { attenduePar } = a.aEcrire;
    return {
      ...fiche(a.aEcrire),
      vers: `${fiche(a.aEcrire).vers}/modifier`,
      titre: a.aEcrire.titre,
      detail: attenduePar ? `Écrivez son texte : « ${attenduePar} » l’attend pour sortir.` : 'Il ne lui manque que son texte.',
      bouton: 'Écrire ce texte',
    };
  }
  if (Object.values(a.parStatut).some((n) => n > 0)) {
    return { icone: 'fiches', titre: 'Préparez la suite', detail: 'Vos fiches vous attendent.', bouton: 'Ouvrir les fiches', vers: '/bibliotheque' };
  }
  return { icone: 'allume', titre: 'Ajoutez votre première fiche', detail: 'Elle reste en réserve : rien ne sort sans vous.', bouton: 'Ajouter une fiche', vers: '/bibliotheque/ajouter' };
}

const echeance = (passe: string, avenir: string, icone: NomIcone, jour: string) =>
  function Echeance(l: LigneDatee) {
    return (
      <Etiquette icone={icone} ton={l.passe ? 'probleme' : 'attention'}>
        {l.le === jour ? 'Aujourd’hui' : `${l.passe ? passe : avenir} ${dateFr(l.le)}`}
      </Etiquette>
    );
  };

interface Liste {
  id: string;
  titre: string;
  icone: NomIcone;
  lignes: LigneFiche[];
  detail?: (l: never) => ReactNode;
  note?: string;
}

function lister(a: Aujourdhui, proprietaire: boolean): Liste[] {
  return [
    {
      id: 'en-ligne', titre: 'Éteintes mais encore en ligne', icone: 'usages', lignes: a.eteintesEnLigne,
      detail: () => <Etiquette icone="alerte" ton="probleme">À retirer</Etiquette>,
    },
    {
      id: 'retenues', titre: 'Allumées, mais retenues', icone: 'retenue', lignes: a.retenues,
      note: `Elles ne sortent plus. ${RAPPEL_SITE}`,
      detail: (l: LigneRetenue) => <span className={u.raison}>{l.raisons.join(' ')}</span>,
    },
    { id: 'a-valider', titre: proprietaire ? 'Attendent votre oui' : 'Attendent le oui du propriétaire', icone: 'a_valider', lignes: a.aValider },
    { id: 'rappels', titre: 'Rappels', icone: 'rappel', lignes: a.rappels, detail: echeance('En retard depuis le', 'Prévu le', 'rappel', a.jour) },
    { id: 'droits', titre: 'Droits qui expirent', icone: 'droits', lignes: a.droits, detail: echeance('Expirés depuis le', 'Fin le', 'droits', a.jour) },
  ];
}

const Lignes = ({ lignes, detail }: Pick<Liste, 'lignes' | 'detail'>) => (
  <ul className={u.liste}>
    {lignes.map((l) => (
      <li key={l.numero}>
        <LienFiche {...l}>{detail?.(l as never)}</LienFiche>
      </li>
    ))}
  </ul>
);

/** Derrière « Tout voir » : une seule liste, en entier. */
function ToutVoir({ liste, page }: { liste: Liste; page: number }) {
  const pages = Math.max(1, Math.ceil(liste.lignes.length / LIGNES_PAR_PAGE));
  const courante = Math.min(pages, page);
  return (
    <div className={u.page}>
      <LienBouton variante="discret" icone="retour" href="/">
        Aujourd’hui
      </LienBouton>
      <h1>{liste.titre}</h1>
      {liste.note && <p className={u.doux}>{liste.note}</p>}
      {liste.lignes.length === 0 ? (
        <EtatVide titre="Plus rien ici" dessin="repos">
          Tout est réglé.
        </EtatVide>
      ) : (
        <>
          <Lignes {...liste} lignes={liste.lignes.slice((courante - 1) * LIGNES_PAR_PAGE, courante * LIGNES_PAR_PAGE)} />
          <Pagination page={courante} pages={pages} adresse={(n) => `/?voir=${liste.id}&page=${n}`} />
        </>
      )}
    </div>
  );
}

export default async function Page({ searchParams }: { searchParams: Promise<Record<string, string | string[] | undefined>> }) {
  if ((await sessionCourante())?.compte.role === 'lecteur') redirect('/sorties');
  const lecture = await exigerSession(EQUIPE);
  const recu = await searchParams;
  const page = Math.min(1_000_000, Math.max(1, Math.trunc(Number(premier(recu.page))) || 1));
  const proprietaire = lecture.session.compte.role === 'proprietaire';
  const a = lireAujourdhui(lecture, new Date().toISOString(), page);
  const listes = lister(a, proprietaire);
  const voulue = listes.find((l) => l.id === premier(recu.voir));
  if (voulue) return <ToutVoir liste={voulue} page={page} />;

  const sauvegarde = listerSauvegardes((await base()).dossier).at(-1);
  const geste = prochainGeste(a, proprietaire);
  const compteurs: { libelle: string; nombre: number; icone: NomIcone; id: string }[] = [
    { libelle: 'À retirer', nombre: a.eteintesEnLigne.length, icone: 'usages', id: 'en-ligne' },
    { libelle: 'Retenues', nombre: a.retenues.length, icone: 'retenue', id: 'retenues' },
    { libelle: 'Rappels', nombre: a.rappels.length, icone: 'rappel', id: 'rappels' },
    { libelle: 'Droits à surveiller', nombre: a.droits.length, icone: 'droits', id: 'droits' },
  ];
  // Un compteur à zéro n'apprend rien : on ne montre que ce qui attend vraiment.
  const enAttente = compteurs.filter((c) => c.nombre > 0);

  // Une fiche n'est montrée qu'une fois : dans la première liste qui la concerne.
  const vues = new Set(geste.numero ? [geste.numero] : []);
  const rappels = new Map(a.rappels.map((l) => [l.numero, l]));
  const dire = echeance('Rappel en retard depuis le', 'Prévu le', 'rappel', a.jour);
  const blocs = listes.map((l) => {
    const montrees = l.lignes.filter((x) => !vues.has(x.numero)).slice(0, LIGNES_PAR_BLOC);
    for (const x of montrees) vues.add(x.numero);
    // Son rappel, s'il y en a un, la suit ici.
    const detail = (x: never) => {
      const rappel = l.id === 'rappels' ? undefined : rappels.get((x as LigneFiche).numero);
      return (
        <>
          {l.detail?.(x)}
          {rappel && dire(rappel)}
        </>
      );
    };
    return { ...l, montrees, detail };
  });

  return (
    <div className={u.page}>
      <h1>Aujourd’hui</h1>

      <section className={s.geste} aria-labelledby="geste">
        <div>
          <p className={s.annonce}>À faire maintenant</p>
          <h2 id="geste">{geste.titre}</h2>
          <p>{geste.detail}</p>
          <Link className={s.bouton} href={geste.vers}>
            {geste.bouton}
            <Icone nom="suite" />
          </Link>
        </div>
        <span className={s.figure}>
          <Icone nom={geste.icone} />
        </span>
      </section>

      {enAttente.length > 0 && (
        <ul className={s.compteurs}>
          {enAttente.map((c) => (
            <li key={c.id} data-genre={c.id}>
              <Link href={`/?voir=${c.id}`}>
                <Icone nom={c.icone} taille={22} />
                <strong>{c.nombre}</strong> <span>{c.libelle}</span>
              </Link>
            </li>
          ))}
        </ul>
      )}

      <section className={s.chemin} aria-labelledby="chemin">
        <h2 id="chemin">Le chemin de vos fiches</h2>
        <ol>
          {(['reserve', 'a_valider', 'pret', 'allume'] as const).map((etape) => (
            <li key={etape} data-statut={etape}>
              <Link href={`/bibliotheque?statut=${etape}`}>
                <Icone nom={etape} taille={22} />
                <strong>{a.parStatut[etape]}</strong> <span>{STATUTS[etape].plusieurs}</span>
              </Link>
            </li>
          ))}
        </ol>
      </section>

      {blocs.some((b) => b.montrees.length > 0) && (
        <div className={s.blocs}>
          {blocs.map(
            (b) =>
              b.montrees.length > 0 && (
                <section key={b.id} id={b.id} aria-labelledby={`titre-${b.id}`}>
                  <h2 id={`titre-${b.id}`}>
                    <Icone nom={b.icone} />
                    {b.titre}
                  </h2>
                  {b.note && <p className={u.doux}>{b.note}</p>}
                  <Lignes lignes={b.montrees} detail={b.detail} />
                  {b.lignes.length > b.montrees.length && (
                    <Link className={s.tout} href={`/?voir=${b.id}`} aria-label={`Tout voir : ${b.titre}`}>
                      Tout voir ({b.lignes.length})
                      <Icone nom="suite" taille={18} />
                    </Link>
                  )}
                </section>
              ),
          )}
        </div>
      )}

      <dl className={u.reperes}>
        {proprietaire && (
          <div>
            <dt>
              <Icone nom="calendrier" taille={18} /> Prochain allumage possible :
            </dt>
            <dd>{a.prochainAllumage === a.jour ? 'dès aujourd’hui' : `le ${dateFr(a.prochainAllumage)}`}</dd>
          </div>
        )}
        <div>
          <dt>
            <Icone nom="donnees" taille={18} /> Dernière sauvegarde :
          </dt>
          <dd>{sauvegarde ? momentFr(sauvegarde.faiteLe) : 'aucune pour le moment'}</dd>
        </div>
      </dl>
    </div>
  );
}
