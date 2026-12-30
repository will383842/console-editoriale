import { NIVEAUX, PUBLICS, statut } from '@console/noyau';
import type { Metadata } from 'next';
import Link from 'next/link';
import { Bouton, LienBouton } from '@/composants/Bouton';
import { Champ, Liste } from '@/composants/Champ';
import { EtatVide } from '@/composants/EtatVide';
import { EtiquetteStatut } from '@/composants/Etiquette';
import { Message } from '@/composants/Message';
import { Pagination } from '@/composants/Pagination';
import { compterEtiquettes, listerFiches } from '@/serveur/fiches';
import { exigerSession } from '@/serveur/next';
import { listerTypes } from '@/serveur/reglages';
import { EQUIPE } from '@/serveur/roles';
import r from '../fiches/fiches.module.css';
import { NIVEAUX_ECRITS, PUBLICS_ECRITS, STATUTS_ECRITS } from '../fiches/textes';
import s from './bibliotheque.module.css';

export const metadata: Metadata = { title: 'Fiches' };

type Parametres = Record<string, string | string[] | undefined>;
const FILTRES = ['type', 'statut', 'public', 'niveau', 'etiquette'] as const;
const TRIS = [
  { valeur: 'recent', libelle: 'Modifiées récemment' },
  { valeur: 'numero', libelle: 'Numéro' },
  { valeur: 'titre', libelle: 'Titre' },
] as const;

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
  const page = listerFiches(lecture, {
    recherche: un('q'),
    type: un('type'),
    statut: un('statut') === 'archive' ? '' : un('statut'),
    archivees: un('statut') === 'archive',
    public: un('public'),
    niveau: un('niveau'),
    etiquette: un('etiquette'),
    tri,
    page: Number(un('page')) || 1,
  });
  const types = listerTypes(lecture.db);
  const nomType = new Map(types.map((t) => [t.code, t.nom]));
  const etiquettes = compterEtiquettes(lecture);
  const nombreFiltres = FILTRES.filter((c) => un(c)).length;
  const filtre = nombreFiltres > 0 || un('q') !== '';

  const adresse = (numeroPage: number) => {
    const p = new URLSearchParams();
    for (const c of ['q', ...FILTRES, 'tri']) if (un(c)) p.set(c, un(c));
    for (const n of choisies) p.append('n', n);
    if (numeroPage > 1) p.set('page', String(numeroPage));
    const suite = p.toString();
    return suite ? `/bibliotheque?${suite}` : '/bibliotheque';
  };
  const tous = (libelle: string, choix: { valeur: string; libelle: string }[]) => [{ valeur: '', libelle }, ...choix];
  const ajouter = <LienBouton href="/bibliotheque/ajouter">Ajouter une fiche</LienBouton>;
  const surLaPage = new Set(page.elements.map((l) => l.fiche.numero));
  const vide = page.total === 0 && !filtre;

  return (
    <>
      <div className={s.tete}>
        <h1>Fiches</h1>
        {!vide && ajouter}
      </div>
      {un('lancees') && <Message ton="succes">{`${Number(un('lancees'))} fiches allumées ensemble.`}</Message>}

      {vide ? (
        <EtatVide titre="Aucune fiche pour l’instant" action={ajouter}>
          Ajoutez une vidéo, un article ou une preuve. Elle reste en réserve : rien ne sort sans votre accord.
        </EtatVide>
      ) : (
        <>
          <form method="get" action="/bibliotheque" className={s.filtres} role="search">
            {choisies.map((n) => (
              <input key={n} type="hidden" name="n" value={n} />
            ))}
            <div className={s.recherche}>
              <Champ libelle="Rechercher" type="search" name="q" defaultValue={un('q')} />
              <Bouton type="submit" variante="secondaire">
                Chercher
              </Bouton>
            </div>
            <details className={r.repli} open={nombreFiltres > 0 || undefined}>
              <summary>Filtrer et trier{nombreFiltres > 0 ? ` (${nombreFiltres})` : ''}</summary>
              <div className={r.dedans}>
                <div className={s.grille}>
                  <Liste libelle="Type" name="type" defaultValue={un('type')} choix={tous('Tous', types.map((t) => ({ valeur: t.code, libelle: t.nom })))} />
                  <Liste
                    libelle="Statut"
                    name="statut"
                    defaultValue={un('statut')}
                    choix={tous('Tous sauf archivées', Object.entries(STATUTS_ECRITS).map(([valeur, libelle]) => ({ valeur, libelle })))}
                  />
                  <Liste libelle="Public" name="public" defaultValue={un('public')} choix={tous('Tous', PUBLICS.map((p) => ({ valeur: p, libelle: PUBLICS_ECRITS[p] })))} />
                  <Liste
                    libelle="Niveau"
                    name="niveau"
                    defaultValue={un('niveau')}
                    choix={tous('Tous', (proprietaire ? NIVEAUX : NIVEAUX.slice(0, 2)).map((n) => ({ valeur: n, libelle: NIVEAUX_ECRITS[n] })))}
                  />
                  <Liste libelle="Étiquette" name="etiquette" defaultValue={un('etiquette')} choix={tous('Toutes', etiquettes.map((e) => ({ valeur: e.nom, libelle: `${e.nom} (${e.nombre})` })))} />
                  <Liste libelle="Ordre" name="tri" defaultValue={tri} choix={[...TRIS]} />
                </div>
                <div className="rangee">
                  <Bouton type="submit" variante="secondaire">
                    Appliquer
                  </Bouton>
                  {filtre && (
                    <Link className={r.liens} href="/bibliotheque">
                      Tout effacer
                    </Link>
                  )}
                </div>
              </div>
            </details>
          </form>

          <p>{page.total > 1 ? `${page.total} fiches` : page.total === 1 ? '1 fiche' : ''}</p>
          {page.total === 0 ? (
            <EtatVide
              titre="Rien ne correspond"
              action={
                <LienBouton variante="secondaire" href="/bibliotheque">
                  Effacer les filtres
                </LienBouton>
              }
            >
              Essayez un autre mot ou moins de filtres.
            </EtatVide>
          ) : (
            <form method="get" action="/bibliotheque/lancer" className="pile">
              {choisies
                .filter((n) => !surLaPage.has(n))
                .map((n) => (
                  <input key={n} type="hidden" name="n" value={n} />
                ))}
              <ul className={s.fiches}>
                {page.elements.map(({ fiche }) => (
                  <li key={fiche.numero}>
                    {proprietaire && (fiche.allumee || fiche.archiveeLe || fiche.niveau === 'jamais') && (
                      // Garde les titres alignés quand il n'y a pas de case.
                      <span className={s.choix} />
                    )}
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
                    <div className={s.corps}>
                      <Link className={s.titre} href={`/fiches/${encodeURIComponent(fiche.numero)}`}>
                        {fiche.titre}
                      </Link>
                      <p className={s.sous}>
                        <span>{fiche.numero}</span>
                        <span>{nomType.get(fiche.type) ?? fiche.type}</span>
                        <span>Niveau : {NIVEAUX_ECRITS[fiche.niveau].toLowerCase()}</span>
                        <EtiquetteStatut statut={statut(fiche)} />
                      </p>
                    </div>
                  </li>
                ))}
              </ul>
              <Pagination page={page.page} pages={page.pages} adresse={adresse} />
              {proprietaire && (
                <div className="rangee">
                  <Bouton type="submit" variante="secondaire">
                    Allumer plusieurs fiches ensemble
                  </Bouton>
                  <span className={r.doux}>
                    Cochez-les d’abord.{choisies.length > 0 ? ` ${choisies.length} déjà choisies.` : ''}
                  </span>
                </div>
              )}
            </form>
          )}
        </>
      )}
    </>
  );
}
