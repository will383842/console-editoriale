import { NIVEAUX, PUBLICS, statut, versionEnAttente, versionValidee, type Fiche } from '@console/noyau';
import type { Metadata } from 'next';
import Link from 'next/link';
import type { ReactNode } from 'react';
import { Bouton, LienBouton } from '@/composants/Bouton';
import { Champ, Liste } from '@/composants/Champ';
import { EtatVide } from '@/composants/EtatVide';
import { EtiquetteStatut, STATUTS, type Statut } from '@/composants/Etiquette';
import { Icone, iconeType, type NomIcone } from '@/composants/Icone';
import { IconeType } from '@/composants/IconeType';
import { Message } from '@/composants/Message';
import { Pagination } from '@/composants/Pagination';
import { compterEtiquettes, compterFiches, listerFiches } from '@/serveur/fiches';
import { tailles } from '@/serveur/images';
import { exigerSession } from '@/serveur/next';
import { listerTypes } from '@/serveur/reglages';
import { EQUIPE } from '@/serveur/roles';
import r from '../fiches/fiches.module.css';
import { adresseImage } from '../fiches/Image';
import { NIVEAUX_CLAIRS, PUBLICS_ECRITS } from '../fiches/textes';
import s from './bibliotheque.module.css';

export const metadata: Metadata = { title: 'Fiches' };

type Parametres = Record<string, string | string[] | undefined>;
/** Les filtres rares, repliés. Le statut et le type ont leurs pastilles. */
const RARES = ['public', 'niveau', 'etiquette'] as const;
const FILTRES = ['type', 'statut', ...RARES] as const;
const PAR_PAGE = 24;
/** L'image de la dernière version, validée ou non. */
const imageDe = (f: Fiche) => (versionEnAttente(f) ?? versionValidee(f))?.image;
const ETAPES: Statut[] = ['reserve', 'a_valider', 'pret', 'allume', 'archive'];
const TRIS = [
  { valeur: 'recent', libelle: 'Modifiées récemment' },
  { valeur: 'numero', libelle: 'Numéro' },
  { valeur: 'titre', libelle: 'Titre' },
] as const;

function Pastille({
  vers, choisie, icone, nombre, children, genre,
}: { vers: string; choisie: boolean; icone?: NomIcone; nombre: number; children: ReactNode; genre?: string }) {
  return (
    <li>
      <Link href={vers} aria-current={choisie ? 'true' : undefined} data-genre={genre}>
        {icone && <Icone nom={icone} taille={18} />}
        <span>{children}</span> <small>{nombre}</small>
      </Link>
    </li>
  );
}

export default async function Page({ searchParams }: { searchParams: Promise<Parametres> }) {
  const lecture = await exigerSession(EQUIPE);
  const proprietaire = lecture.session.compte.role === 'proprietaire';
  const recus = await searchParams;
  const un = (nom: string) => {
    const v = recus[nom];
    return (Array.isArray(v) ? v[0] : v)?.slice(0, 200) ?? '';
  };
  // Les fiches déjà choisies pour un lancement groupé suivent d'une page à l'autre.
  const choisies = [...new Set([recus.n ?? []].flat())].slice(0, 100);
  const tri = TRIS.find((t) => t.valeur === un('tri'))?.valeur ?? 'recent';
  const enListe = un('vue') === 'liste';
  const commun = { recherche: un('q'), public: un('public'), niveau: un('niveau'), etiquette: un('etiquette') };
  const page = listerFiches(lecture, {
    ...commun,
    type: un('type'),
    statut: un('statut') === 'archive' ? '' : un('statut'),
    archivees: un('statut') === 'archive',
    tri,
    page: Number(un('page')) || 1,
    parPage: PAR_PAGE,
  });
  // Chaque pastille compte ce qu'elle montrerait, avec les autres filtres en cours.
  const comptes = [
    ...compterFiches(lecture, commun).map((c) => ({ ...c, archivee: false })),
    ...compterFiches(lecture, { ...commun, archivees: true }).map((c) => ({ ...c, statut: 'archive', archivee: true })),
  ];
  const compter = (pour: { statut: string; type: string }) =>
    comptes
      .filter((c) => (pour.statut ? c.statut === pour.statut : !c.archivee) && (!pour.type || c.type === pour.type))
      .reduce((n, c) => n + c.nombre, 0);
  const mesures = tailles(lecture.db, page.elements.map((l) => imageDe(l.fiche)));
  const types = listerTypes(lecture.db);
  const nomType = new Map(types.map((t) => [t.code, t.nom]));
  const etiquettes = compterEtiquettes(lecture);
  const nombreRares = RARES.filter((c) => un(c)).length + (tri === 'recent' ? 0 : 1);
  const filtre = un('q') !== '' || FILTRES.some((c) => un(c));

  /** L'adresse en cours, avec d'autres valeurs. Changer un filtre ramène à la première page. */
  const avec = (changes: Record<string, string>) => {
    const p = new URLSearchParams();
    for (const c of ['q', ...FILTRES, 'tri', 'vue']) {
      const v = changes[c] ?? un(c);
      if (v) p.set(c, v);
    }
    for (const n of choisies) p.append('n', n);
    if (changes.page) p.set('page', changes.page);
    const suite = p.toString();
    return suite ? `/bibliotheque?${suite}` : '/bibliotheque';
  };
  const adresse = (n: number) => avec(n > 1 ? { page: String(n) } : {});
  const tous = (libelle: string, choix: { valeur: string; libelle: string }[]) => [{ valeur: '', libelle }, ...choix];
  const ajouter = (
    <LienBouton href="/bibliotheque/ajouter" icone="ajouter">
      Ajouter une fiche
    </LienBouton>
  );
  const surLaPage = new Set(page.elements.map((l) => l.fiche.numero));
  // Même quand tout est archivé, on doit pouvoir retrouver ses fiches.
  const vide = !filtre && comptes.length === 0;

  return (
    <>
      <div className={s.tete}>
        <h1>Fiches</h1>
        {!vide && ajouter}
      </div>
      {un('lancees') && <Message ton="succes">{`${Number(un('lancees'))} fiches allumées ensemble.`}</Message>}

      {vide ? (
        <EtatVide titre="Aucune fiche pour l’instant" action={ajouter}>
          Une vidéo, un article, une preuve : tout commence ici.
        </EtatVide>
      ) : (
        <>
          <form method="get" action="/bibliotheque" className={s.filtres} role="search">
            {choisies.map((n) => (
              <input key={n} type="hidden" name="n" value={n} />
            ))}
            {['type', 'statut', 'vue'].map((c) => un(c) && <input key={c} type="hidden" name={c} value={un(c)} />)}
            <div className={s.recherche}>
              <Champ libelle="Rechercher" libelleCache type="search" name="q" placeholder="Un mot, un titre, un numéro" defaultValue={un('q')} />
              <Bouton type="submit" variante="secondaire" icone="chercher">
                <span>Chercher</span>
              </Bouton>
            </div>
            <details className={s.rares} open={nombreRares > 0 || undefined}>
              <summary>
                <Icone nom="filtrer" taille={18} />
                Filtrer et trier{nombreRares > 0 ? ` (${nombreRares})` : ''}
              </summary>
              <div className={s.grille}>
                <Liste libelle="Public" name="public" defaultValue={un('public')} choix={tous('Tous', PUBLICS.map((p) => ({ valeur: p, libelle: PUBLICS_ECRITS[p] })))} />
                <Liste
                  libelle="Peut-elle sortir ?"
                  name="niveau"
                  defaultValue={un('niveau')}
                  choix={tous('Toutes', (proprietaire ? NIVEAUX : NIVEAUX.slice(0, 2)).map((n) => ({ valeur: n, libelle: NIVEAUX_CLAIRS[n].mots })))}
                />
                <Liste libelle="Étiquette" name="etiquette" defaultValue={un('etiquette')} choix={tous('Toutes', etiquettes.map((e) => ({ valeur: e.nom, libelle: `${e.nom} (${e.nombre})` })))} />
                <Liste libelle="Ordre" name="tri" defaultValue={tri} choix={[...TRIS]} />
                <Bouton type="submit" variante="secondaire">
                  Appliquer
                </Bouton>
              </div>
            </details>
          </form>

          <div className={s.pastilles}>
            <nav aria-label="Statut">
              <ul>
                <Pastille vers={avec({ statut: '' })} choisie={!un('statut')} nombre={compter({ statut: '', type: un('type') })}>
                  Toutes
                </Pastille>
                {ETAPES.map((e) => {
                  const nombre = compter({ statut: e, type: un('type') });
                  // Les archives ne prennent de place que s'il y en a.
                  if (e === 'archive' && nombre === 0 && un('statut') !== e) return null;
                  return (
                    <Pastille key={e} vers={avec({ statut: e })} choisie={un('statut') === e} icone={e} nombre={nombre} genre={e}>
                      {STATUTS[e].plusieurs}
                    </Pastille>
                  );
                })}
              </ul>
            </nav>
            <details className={s.types} open={un('type') !== '' || undefined}>
              <summary>
                <Icone nom="types" taille={18} />
                Choisir un type
                <Icone nom="bas" taille={16} />
              </summary>
              <nav aria-label="Type">
                <ul>
                  {types.map((t) => {
                    const nombre = compter({ statut: un('statut'), type: t.code });
                    const choisi = un('type') === t.code;
                    if (nombre === 0 && !choisi) return null;
                    return (
                      <Pastille key={t.code} vers={avec({ type: choisi ? '' : t.code })} choisie={choisi} icone={iconeType(t.code)} nombre={nombre}>
                        {t.nom}
                      </Pastille>
                    );
                  })}
                </ul>
              </nav>
            </details>
          </div>

          <div className={s.barre}>
            <p>
              <span>{page.total > 1 ? `${page.total} fiches` : page.total === 1 ? '1 fiche' : ''}</span>
              {filtre && (
                <Link className={r.liens} href={enListe ? '/bibliotheque?vue=liste' : '/bibliotheque'}>
                  Tout effacer
                </Link>
              )}
            </p>
            <nav aria-label="Affichage" className={s.vues}>
              <Link href={avec({ vue: '' })} aria-current={enListe ? undefined : 'true'}>
                <Icone nom="cartes" taille={18} />
                Cartes
              </Link>
              <Link href={avec({ vue: 'liste' })} aria-current={enListe ? 'true' : undefined}>
                <Icone nom="liste" taille={18} />
                Liste
              </Link>
            </nav>
          </div>

          {page.total === 0 ? (
            <EtatVide
              titre="Rien ne correspond"
              dessin="recherche"
              action={
                <LienBouton variante="secondaire" href="/bibliotheque">
                  Effacer les filtres
                </LienBouton>
              }
            >
              Essayez un autre mot ou moins de filtres.
            </EtatVide>
          ) : (
            <form method="get" action="/bibliotheque/lancer" className={s.resultats}>
              {choisies
                .filter((n) => !surLaPage.has(n))
                .map((n) => (
                  <input key={n} type="hidden" name="n" value={n} />
                ))}
              <ul className={enListe ? s.lignes : s.cartes}>
                {page.elements.map(({ fiche }) => {
                  const empreinte = imageDe(fiche);
                  const mesure = empreinte ? mesures.get(empreinte) : undefined;
                  return (
                    <li key={fiche.numero} data-statut={statut(fiche)}>
                      {/* La photo remplace l'icône. Le titre est écrit à côté : texte alternatif vide. */}
                      {empreinte && mesure ? (
                        // eslint-disable-next-line @next/next/no-img-element
                        <img
                          className={s.vignette} src={adresseImage(empreinte, true)} alt="" loading="lazy"
                          width={mesure.largeur} height={mesure.hauteur}
                        />
                      ) : (
                        <IconeType type={fiche.type} />
                      )}
                      <div className={s.corps}>
                        <Link className={s.titre} href={`/fiches/${encodeURIComponent(fiche.numero)}`}>
                          {fiche.titre}
                        </Link>
                        <p className={s.sous}>
                          <span>{nomType.get(fiche.type) ?? fiche.type}</span>
                          <span>
                            <Icone nom={fiche.niveau} taille={15} />
                            {NIVEAUX_CLAIRS[fiche.niveau].mots}
                          </span>
                        </p>
                      </div>
                      <p className={s.etat}>
                        <EtiquetteStatut statut={statut(fiche)} />
                        <span className={s.numero}>{fiche.numero}</span>
                      </p>
                      {proprietaire && !fiche.allumee && !fiche.archiveeLe && fiche.niveau !== 'jamais' && (
                        <label className={s.choix}>
                          <input
                            type="checkbox"
                            name="n"
                            value={fiche.numero}
                            defaultChecked={choisies.includes(fiche.numero)}
                            aria-label={`Choisir ${fiche.numero}`}
                          />
                        </label>
                      )}
                    </li>
                  );
                })}
              </ul>
              {proprietaire && un('statut') !== 'archive' && (
                <div className={s.ensemble}>
                  <Bouton type="submit" variante="secondaire" icone="allume">
                    Allumer plusieurs fiches ensemble
                  </Bouton>
                  <span>
                    Cochez-les d’abord.{choisies.length > 0 ? ` ${choisies.length} déjà choisies.` : ''}
                  </span>
                </div>
              )}
              <Pagination page={page.page} pages={page.pages} adresse={adresse} />
            </form>
          )}
        </>
      )}
    </>
  );
}
