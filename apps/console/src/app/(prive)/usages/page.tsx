import type { Metadata } from 'next';
import Link from 'next/link';
import { Confirmation } from '@/composants/Confirmation';
import { Icone, iconeSupport } from '@/composants/Icone';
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
          {vue === 'support' ? <LienFiche numero={l.numero} titre={l.titre} type={l.type} /> : <p className={s.support}><Icone nom={iconeSupport(l.support)} /><strong>{l.support}</strong></p>}
          <p className={s.etiquettes}>
            <Etiquette icone={l.retireLe ? 'coche' : 'site'} ton={l.retireLe ? 'neutre' : l.aRetirer ? 'probleme' : 'succes'}>
              {l.retireLe ? `Retiré le ${dateFr(l.retireLe)}` : 'En ligne'}
            </Etiquette>
            {l.aRetirer && (
              <Etiquette icone="alerte" ton="probleme">{l.aRetirer === 'eteinte' ? 'Fiche éteinte : à retirer' : 'Fiche retenue : à retirer'}</Etiquette>
            )}
            {l.tiersNonMaitrise && <Etiquette ton="attention">Tiers, non maîtrisé</Etiquette>}
            <span className={s.doux}>Sorti le {dateFr(l.sortiLe)}</span>
          </p>
          {l.lien ? (
            <a className={s.adresse} href={l.lien} target="_blank" rel="noreferrer noopener">
              <span>{l.lien}</span>
              <Icone nom="dehors" taille={16} />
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
          <ul className={s.alertes}>
            {alertes.slice(0, 10).map((a) => (
              <li key={a.numero}>
                <LienFiche numero={a.numero} titre={`${a.titre} (${a.allumee ? 'retenue' : 'éteinte'})`} type={a.type} />
              </li>
            ))}
          </ul>
        </Message>
      )}
      <AjouterSortie fiches={fichesAvecTexte(lecture)} supports={supportsConnus(lecture)} jour={jourParis(maintenant)} vue={vue} />
      {total === 0 ? (
        <EtatVide titre="Aucune sortie notée" dessin="sortie">
          Quand vous publiez un texte, notez-le dans « Préparer » ou ajoutez son lien ici.
        </EtatVide>
      ) : (
        <>
          <nav aria-label="Ranger les sorties">
            <ul className={s.choix}>
              <li>
                <Link href="/usages?vue=support" aria-current={vue === 'support' ? 'page' : undefined}>
                  <Icone nom="support" taille={18} />
                  Par support
                </Link>
              </li>
              <li>
                <Link href="/usages?vue=fiche" aria-current={vue === 'fiche' ? 'page' : undefined}>
                  <Icone nom="fiches" taille={18} />
                  Par fiche
                </Link>
              </li>
            </ul>
          </nav>
          {[...groupes].map(([cle, sorties]) => (
            <section key={cle} className={s.bloc}>
              <h2 className={s.support}>{vue === 'support' ? <><Icone nom={iconeSupport(cle)} />{cle}</> : <LienFiche numero={cle} titre={sorties[0]!.titre} type={sorties[0]!.type} />}</h2>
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
