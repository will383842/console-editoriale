import type { Metadata } from 'next';
import Link from 'next/link';
import { Confirmation } from '@/composants/Confirmation';
import { EtatVide } from '@/composants/EtatVide';
import { Etiquette } from '@/composants/Etiquette';
import { Message } from '@/composants/Message';
import { Pagination } from '@/composants/Pagination';
import { exigerSession } from '@/serveur/next';
import { EQUIPE } from '@/serveur/roles';
import { jourParis } from '@console/noyau';
import { retirer } from './actions';
import { dateFr, premier } from './format';
import { AjouterLienManquant, AjouterSortie } from './Formulaires';
import { fichesAvecTexte, lireSorties, supportsConnus, type LigneSortie, type Vue } from './lecture';
import { LienFiche } from './Lignes';
import s from './suivi.module.css';

export const metadata: Metadata = { title: 'Où c’est sorti' };

const NOTES: Record<string, string> = {
  ajoute: 'La sortie est notée.',
  lien: 'Le lien est ajouté.',
  retire: 'La sortie est marquée comme retirée.',
};

function Sortie({ l, vue }: { l: LigneSortie; vue: Vue }) {
  return (
    <li>
      <div className={s.sortie}>
        <div>
          {vue === 'support' ? <LienFiche numero={l.numero} titre={l.titre} /> : <p><strong>{l.support}</strong></p>}
          <p className={s.etiquettes}>
            <Etiquette ton={l.retireLe ? 'neutre' : l.aRetirer ? 'probleme' : 'succes'}>
              {l.retireLe ? `Retiré le ${dateFr(l.retireLe)}` : 'En ligne'}
            </Etiquette>
            {l.aRetirer && (
              <Etiquette ton="probleme">{l.aRetirer === 'eteinte' ? 'Fiche éteinte : à retirer' : 'Fiche retenue : à retirer'}</Etiquette>
            )}
            {l.tiersNonMaitrise && <Etiquette ton="attention">Tiers, non maîtrisé</Etiquette>}
          </p>
          <p className={s.doux}>Sorti le {dateFr(l.sortiLe)}</p>
          {l.lien ? (
            <a className={s.adresse} href={l.lien} target="_blank" rel="noreferrer noopener">
              {l.lien}
            </a>
          ) : (
            <AjouterLienManquant id={l.id} vue={vue} sujet={`${l.numero}, ${l.support}`} />
          )}
        </div>
        {!l.retireLe && (
          <Confirmation
            libelle="Marquer comme retiré"
            titre="Ce contenu est-il retiré ?"
            confirmer="Oui, il est retiré"
            action={retirer}
            champs={{ id: l.id, vue }}
          >
            <p>
              {l.numero} sur {l.support}. La console ne retire rien elle-même : faites-le d’abord sur place.
            </p>
          </Confirmation>
        )}
      </div>
    </li>
  );
}

export default async function Page({ searchParams }: { searchParams: Promise<Record<string, string | string[] | undefined>> }) {
  const lecture = await exigerSession(EQUIPE);
  const recu = await searchParams;
  const vue: Vue = premier(recu.vue) === 'fiche' ? 'fiche' : 'support';
  const note = premier(recu.note);
  const maintenant = new Date().toISOString();
  const { lignes, alertes, total, page, pages } = lireSorties(lecture, maintenant, { vue, page: Number(premier(recu.page)) });

  // Les lignes arrivent déjà rangées : on les regroupe dans l'ordre.
  const groupes = new Map<string, LigneSortie[]>();
  for (const l of lignes) {
    const cle = vue === 'support' ? l.support : l.numero;
    groupes.set(cle, [...(groupes.get(cle) ?? []), l]);
  }

  return (
    <div className={s.page}>
      <h1>Où c’est sorti</h1>
      {NOTES[note] && <Message ton="succes">{NOTES[note]}</Message>}
      {note === 'echec' && <Message ton="probleme">Rien n’a été changé. Réessayez.</Message>}
      {alertes.length > 0 && (
        <Message ton="probleme">
          <p>
            <strong>
              {alertes.length > 1
                ? `${alertes.length} fiches à retirer : encore en ligne alors qu’elles ne sont plus publiques.`
                : '1 fiche à retirer : encore en ligne alors qu’elle n’est plus publique.'}
            </strong>
          </p>
          <ul>
            {alertes.slice(0, 10).map((a) => (
              <li key={a.numero}>
                <LienFiche numero={a.numero} titre={`${a.titre} (${a.allumee ? 'retenue' : 'éteinte'})`} />
              </li>
            ))}
          </ul>
        </Message>
      )}
      <AjouterSortie fiches={fichesAvecTexte(lecture)} supports={supportsConnus(lecture)} jour={jourParis(maintenant)} vue={vue} />
      {total === 0 ? (
        <EtatVide titre="Aucune sortie notée">
          Quand vous publiez un texte, notez-le dans « Sorties » ou ajoutez son lien ici.
        </EtatVide>
      ) : (
        <>
          <nav aria-label="Ranger les sorties">
            <ul className={s.choix}>
              <li>
                <Link href="/usages?vue=support" aria-current={vue === 'support' ? 'page' : undefined}>
                  Par support
                </Link>
              </li>
              <li>
                <Link href="/usages?vue=fiche" aria-current={vue === 'fiche' ? 'page' : undefined}>
                  Par fiche
                </Link>
              </li>
            </ul>
          </nav>
          {[...groupes].map(([cle, sorties]) => (
            <section key={cle} className={s.bloc}>
              <h2>{vue === 'support' ? cle : <LienFiche numero={cle} titre={sorties[0]!.titre} />}</h2>
              <ul className={s.liste}>
                {sorties.map((l) => (
                  <Sortie key={l.id} l={l} vue={vue} />
                ))}
              </ul>
            </section>
          ))}
          <Pagination page={page} pages={pages} adresse={(n) => `/usages?vue=${vue}&page=${n}`} />
        </>
      )}
    </div>
  );
}
