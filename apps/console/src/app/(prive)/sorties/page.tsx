import { jourParis, type ElementPublic } from '@console/noyau';
import type { Metadata } from 'next';
import Link from 'next/link';
import { Bouton, LienBouton } from '@/composants/Bouton';
import { Champ } from '@/composants/Champ';
import { EtatVide } from '@/composants/EtatVide';
import { Etiquette } from '@/composants/Etiquette';
import { Icone, iconeSupport } from '@/composants/Icone';
import { IconeType } from '@/composants/IconeType';
import { Message } from '@/composants/Message';
import { Pagination } from '@/composants/Pagination';
import { tailles, type Taille } from '@/serveur/images';
import { exigerSession } from '@/serveur/next';
import { TOUS } from '@/serveur/roles';
import { dateFr, pluriel, premier } from '../usages/format';
import { supportsConnus } from '../usages/lecture';
import s from '../usages/suivi.module.css';
import { ImageFiche } from '../fiches/Image';
import { ELEMENTS_PAR_PAGE, apercuPublic, imagesPubliques, propositions, texteACopier, type Proposition } from './lecture';
import { Publication } from './Publication';

export const metadata: Metadata = { title: 'Préparer une sortie' };

const PUBLICS = { medias: 'Médias', dirigeants: 'Dirigeants', grand_public: 'Grand public' };

const adresse = (parametres: Record<string, string>) => `/sorties?${new URLSearchParams(parametres)}`;

/** Tout ce que l'export public montre de cette fiche, en plus du texte. */
function Details({ e }: { e: ElementPublic }) {
  const lignes: [string, string | null][] = [
    ['Titre public', e.titre],
    ['Date', e.date && dateFr(e.date)],
    ['Lien', e.lien],
    ['Auteur', e.auteur],
    ['Publics', e.publics.map((p) => PUBLICS[p]).join(', ') || null],
    ['Supports', e.supports.join(', ') || null],
  ];
  return (
    <dl className={s.reperes}>
      {lignes.map(([nom, valeur]) =>
        valeur ? (
          <div key={nom}>
            <dt>{nom} :</dt>
            <dd>{valeur}</dd>
          </div>
        ) : null,
      )}
    </dl>
  );
}

/** Le lecteur : l'aperçu de l'export public, rien d'autre. */
type Images = Map<string, Taille & { empreinte: string }>;

function Apercu({ elements, page, images }: { elements: ElementPublic[]; page: number; images: Images }) {
  if (elements.length === 0) {
    return <EtatVide titre="Rien n’est public" dessin="repos">Aucun contenu n’est allumé pour le moment.</EtatVide>;
  }
  const pages = Math.ceil(elements.length / ELEMENTS_PAR_PAGE);
  const courante = Math.min(pages, Math.max(1, Math.trunc(page) || 1));
  return (
    <>
      <p className={s.doux}>Voici ce qui est public aujourd’hui : {pluriel(elements.length, 'contenu', 'contenus')}.</p>
      {elements.slice((courante - 1) * ELEMENTS_PAR_PAGE, courante * ELEMENTS_PAR_PAGE).map((e) => (
        <article key={e.numero} className={s.apercu}>
          <h2>{e.titre ?? 'Sans titre'}</h2>
          {images.has(e.numero) && (
            <ImageFiche image={{ ...images.get(e.numero)!, alt: e.titre ?? 'Image sans titre' }} note="L’image ne part pas dans l’export public." />
          )}
          <p className={s.mots}>{e.texte}</p>
          <Details e={{ ...e, titre: null }} />
        </article>
      ))}
      <Pagination page={courante} pages={pages} adresse={(n) => adresse({ page: String(n) })} />
    </>
  );
}

function Liste({ lignes, support, recherche, page }: { lignes: Proposition[]; support: string; recherche: string; page: number }) {
  const pages = Math.max(1, Math.ceil(lignes.length / ELEMENTS_PAR_PAGE));
  const courante = Math.min(pages, Math.max(1, Math.trunc(page) || 1));
  return (
    <section className={`${s.bloc} ${s.page}`}>
      <h2>Choisissez un contenu pour {support}</h2>
      <form className={s.recherche} action="/sorties" role="search">
        <input type="hidden" name="support" value={support} />
        <Champ libelle="Chercher" name="q" type="search" defaultValue={recherche} />
        <Bouton type="submit" variante="secondaire" icone="chercher">
          Chercher
        </Bouton>
      </form>
      {lignes.length === 0 ? (
        <EtatVide titre={recherche ? 'Aucun résultat' : 'Rien ne peut sortir'} dessin={recherche ? 'recherche' : 'repos'}>
          {recherche ? 'Essayez un autre mot.' : 'Seules les fiches allumées, avec un texte validé, apparaissent ici.'}
        </EtatVide>
      ) : (
        <ul className={s.liste}>
          {lignes.slice((courante - 1) * ELEMENTS_PAR_PAGE, courante * ELEMENTS_PAR_PAGE).map((p) => (
            <li key={p.element.numero}>
              <Link className={s.lien} href={adresse({ support, fiche: p.element.numero })}>
                <IconeType type={p.element.type} taille="s" />
                <span className={s.corps}>
                  <span className={s.nom}>{p.titre}</span>{' '}
                  <span className={s.suite}>
                    {p.prevue && <Etiquette icone="calendrier" ton="info">Prévue ici</Etiquette>}
                    {p.dejaLe && <Etiquette icone="coche" ton="neutre">{`Déjà sortie le ${dateFr(p.dejaLe)}`}</Etiquette>}
                    <span className={s.numero}>{p.element.numero}</span>
                  </span>
                </span>
              </Link>
            </li>
          ))}
        </ul>
      )}
      <Pagination page={courante} pages={pages} adresse={(n) => adresse({ support, q: recherche, page: String(n) })} />
    </section>
  );
}

export default async function Page({ searchParams }: { searchParams: Promise<Record<string, string | string[] | undefined>> }) {
  const lecture = await exigerSession(TOUS);
  const recu = await searchParams;
  const maintenant = new Date().toISOString();
  const page = Number(premier(recu.page));

  const images = (): Images => {
    const parNumero = imagesPubliques(lecture, maintenant);
    const mesures = tailles(lecture.db, [...parNumero.values()]);
    return new Map([...parNumero].map(([n, empreinte]) => [n, { empreinte, ...mesures.get(empreinte)! }]));
  };

  if (lecture.session.compte.role === 'lecteur') {
    return (
      <div className={s.page}>
        <h1>Ce qui est public</h1>
        <Apercu elements={apercuPublic(lecture, maintenant)} page={page} images={images()} />
      </div>
    );
  }

  const support = premier(recu.support).trim().slice(0, 60);
  const recherche = premier(recu.q).slice(0, 200);
  const numero = premier(recu.fiche);
  const supports = supportsConnus(lecture);
  if (support && !supports.some((n) => n.toLowerCase() === support.toLowerCase())) supports.push(support);
  const lignes = support ? propositions(lecture, maintenant, support, numero ? '' : recherche) : [];
  const choisie = numero ? lignes.find((p) => p.element.numero === numero) : undefined;

  return (
    <div className={s.page}>
      <h1>Préparer une sortie</h1>
      {premier(recu.note) === 'ok' && (
        <Message ton="succes">
          <p>
            C’est noté. La console n’a rien publié. <Link href="/usages">Voir où c’est sorti</Link>
          </p>
        </Message>
      )}
      {!support && propositions(lecture, maintenant, '').length === 0 && (
        <EtatVide titre="Rien ne peut sortir pour le moment" dessin="repos">
          Seules les fiches allumées, avec un texte validé, peuvent sortir.
        </EtatVide>
      )}
      <nav aria-label="Support">
        <p className={s.question}>{support ? 'Support choisi' : 'Où allez-vous publier ?'}</p>
        <ul className={s.tuiles}>
          {supports.map((n) => (
            <li key={n}>
              <Link href={adresse({ support: n })} aria-current={n.toLowerCase() === support.toLowerCase() ? 'true' : undefined}>
                <Icone nom={iconeSupport(n)} taille={24} />
                <span>{n}</span>
              </Link>
            </li>
          ))}
        </ul>
      </nav>
      <details className={`${s.plier} ${s.sansCadre}`} open={supports.length === 0 ? true : undefined}>
        <summary><Icone nom="ajouter" /><span>Un autre support</span></summary>
        <div>
          <form className={s.recherche} action="/sorties">
            <Champ libelle="Nom du support" name="support" required maxLength={60} />
            <Bouton type="submit" variante="secondaire">
              Choisir
            </Bouton>
          </form>
        </div>
      </details>
      {support && !numero && <Liste lignes={lignes} support={support} recherche={recherche} page={page} />}
      {support && numero && !choisie && (
        <Message ton="attention">
          <p>
            Cette fiche ne peut pas sortir. <Link href={adresse({ support })}>Revenir à la liste</Link>
          </p>
        </Message>
      )}
      {choisie && (
        <>
          <p>
            <LienBouton variante="discret" icone="retour" href={adresse({ support })}>
              Choisir un autre contenu
            </LienBouton>
          </p>
          <section className={s.apercu}>
            <h2>
              {choisie.titre} <span className={s.numero}>{choisie.element.numero}</span>
            </h2>
            {choisie.dejaLe && <Message ton="attention">Déjà sortie sur {support} le {dateFr(choisie.dejaLe)}.</Message>}
            {choisie.image && (
              <ImageFiche
                image={{ empreinte: choisie.image, ...tailles(lecture.db, [choisie.image]).get(choisie.image)!, alt: choisie.element.titre ?? choisie.titre }}
                telecharger={choisie.element.numero}
              />
            )}
            <Details e={choisie.element} />
          </section>
          <Publication
            key={`${choisie.element.numero}-${support}`}
            fiche={choisie.element.numero}
            support={support}
            versionNumero={choisie.versionNumero}
            texte={texteACopier(choisie.element)}
            jour={jourParis(maintenant)}
          />
        </>
      )}
    </div>
  );
}
