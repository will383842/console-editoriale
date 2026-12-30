import type { Fiche } from '@console/noyau';
import type { ReactNode } from 'react';
import { Icone, type NomIcone } from '@/composants/Icone';
import s from './fiches.module.css';
import { jourEcrit } from './textes';

function hote(lien: string): string {
  try {
    return new URL(lien).host;
  } catch {
    return lien;
  }
}

/** Le texte public, mis en page comme un lecteur le verra. */
export function Lecture({
  id, repere, icone, detail, fiche, texte, ton, image,
}: {
  id: string;
  repere: string;
  icone: NomIcone;
  detail: string;
  fiche: Pick<Fiche, 'titrePublic' | 'auteur' | 'dateEvenement' | 'lien'>;
  texte: string;
  ton: 'attente' | 'public' | 'valide';
  /** L'image de cette version, au-dessus des mots. */
  image?: ReactNode;
}) {
  const signature = [fiche.auteur, fiche.dateEvenement && jourEcrit(fiche.dateEvenement)].filter(Boolean).join(' · ');
  return (
    <article className={s.lecture} id={id} aria-labelledby={`titre-${id}`} data-ton={ton}>
      <header>
        <h2 id={`titre-${id}`}>
          <Icone nom={icone} taille={18} />
          {repere}
        </h2>
        <p>{detail}</p>
      </header>
      {image}
      {fiche.titrePublic ? <p className={s.titrePublic} data-long={fiche.titrePublic.length > 120 || undefined}>{fiche.titrePublic}</p> : <p className={s.sansTitre}>Sans titre public</p>}
      {texte === '' && image ? <p className={s.sansTitre}>Pas de texte public.</p> : <p className={s.mots}>{texte}</p>}
      {(signature || fiche.lien) && (
        <footer>
          {signature && <span>{signature}</span>}
          {fiche.lien && (
            <a href={fiche.lien} rel="noreferrer noopener" target="_blank">
              {hote(fiche.lien)}
              <Icone nom="dehors" taille={16} />
              <span className="invisible"> (nouvel onglet)</span>
            </a>
          )}
        </footer>
      )}
    </article>
  );
}

export type Etape = 'faite' | 'en_cours' | 'a_venir' | 'arretee';
const DITS: Record<Etape, string> = { faite: 'fait', en_cours: 'en cours', a_venir: 'à venir', arretee: 'à l’arrêt' };

/** Le chemin d'une fiche : écrite, validée, allumée. */
export function Chemin({ etapes }: { etapes: { nom: string; icone: NomIcone; etat: Etape }[] }) {
  return (
    <ol className={s.chemin}>
      {etapes.map((e) => (
        <li key={e.nom} data-etat={e.etat} aria-current={e.etat === 'en_cours' ? 'step' : undefined}>
          <span>
            <Icone nom={e.etat === 'faite' && e.icone !== 'allume' ? 'coche' : e.icone} taille={22} />
          </span>
          <strong>{e.nom}</strong>
          <small>{DITS[e.etat]}</small>
        </li>
      ))}
    </ol>
  );
}

/** Une ligne repliée, avec son icône. */
export function Repli({ icone, titre, ouvert, children }: { icone: NomIcone; titre: string; ouvert?: boolean; children: ReactNode }) {
  return (
    <details className={s.repli} open={ouvert || undefined}>
      <summary>
        <Icone nom={icone} />
        <span>{titre}</span>
        <Icone nom="bas" taille={18} />
      </summary>
      <div className={s.dedans}>{children}</div>
    </details>
  );
}
