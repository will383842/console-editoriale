import { famille, type Bloc, type Plan } from '../lib/plan.ts';
import type { Element } from '../lib/schema.ts';
import { dateLisible, extrait, lienSur, paragraphes } from '../lib/texte.ts';

export function Texte({ texte }: { texte: string }) {
  return <>{paragraphes(texte).map((p, i) => <p key={i}>{p}</p>)}</>;
}

export function Meta({ element }: { element: Element }) {
  if (!element.auteur && !element.date) return null;
  return (
    <p className="meta">
      {element.auteur && <span>{element.auteur}</span>}
      {element.date && <time dateTime={element.date}>{dateLisible(element.date)}</time>}
    </p>
  );
}

export function LienOriginal({ element, libelle }: { element: Element; libelle: string }) {
  const lien = lienSur(element.lien);
  if (!lien) return null;
  return (
    <p>
      <a className="original" href={lien} target="_blank" rel="noopener noreferrer">
        {libelle}
        <span className="cache"> : {element.titre ?? extrait(element.texte, 60)} (nouvel onglet)</span>
        <span aria-hidden="true"> ↗</span>
      </a>
    </p>
  );
}

const ORIGINAL: Record<string, string> = {
  video: 'Voir la vidéo', podcast: 'Écouter le podcast', interview: 'Lire ou voir l’interview',
};

const ETIQUETTE: Record<string, string> = {
  'article-de-presse': 'Article de presse', interview: 'Interview', podcast: 'Podcast', video: 'Vidéo',
};

/** Sur une page qui renvoie ailleurs (l'accueil), un long texte est résumé. */
function Corps({ element, bloc, secondaire }: { element: Element; bloc: Bloc; secondaire?: boolean }) {
  const classe = secondaire ? 'secondaire' : undefined;
  if (bloc.suite && element.texte.length > 200) return <p className={classe}>{extrait(element.texte, 150)}</p>;
  return <div className={classe}><Texte texte={element.texte} /></div>;
}

function Carte({ element, bloc, plan }: { element: Element; bloc: Bloc; plan: Plan }) {
  const titre = element.titre;
  // Sur l'accueil, à plusieurs, le titre suffit : la page complète donne le texte.
  const titreSeul = Boolean(bloc.suite && titre && bloc.elements.length > 1);
  const resume = () => (
    <p className={titreSeul ? 'resume secondaire' : 'resume'}>{extrait(element.texte, bloc.suite ? 130 : 200)}</p>
  );
  switch (bloc.forme) {
    case 'chiffres':
      return (
        <li className="carte">
          {titre && <p className="grand">{titre}</p>}
          <Corps element={element} bloc={bloc} secondaire={titreSeul} />
        </li>
      );
    case 'citations':
      return (
        <li className="carte">
          {titre && <h3>{titre}</h3>}
          <Corps element={element} bloc={bloc} secondaire={titreSeul} />
          <Meta element={element} />
          <LienOriginal element={element} libelle="Voir la source" />
        </li>
      );
    case 'originaux': {
      // Presse : un début de texte et le lien, jamais le texte entier.
      const genre = famille(element.type);
      return (
        <li className="carte">
          {/* Sur l'accueil, la presse est mêlée : chaque carte dit ce qu'elle est. */}
          {bloc.cle === 'presse' && <p className="etiquette">{ETIQUETTE[genre]}</p>}
          <Meta element={element} />
          {titre && <h3>{titre}</h3>}
          {resume()}
          <LienOriginal element={element} libelle={ORIGINAL[genre] ?? 'Lire l’original'} />
        </li>
      );
    }
    case 'titres':
      return (
        <li className="carte lien-entier">
          <Meta element={element} />
          <h3><a href={plan.adresseArticle.get(element)}>{titre ?? extrait(element.texte, 80)}</a></h3>
          {resume()}
        </li>
      );
    default:
      return (
        <li className="carte">
          <Meta element={element} />
          <div className="contenu">
            {titre && <h3>{titre}</h3>}
            {!titreSeul && <Corps element={element} bloc={bloc} />}
            <LienOriginal element={element} libelle="Voir la source" />
          </div>
        </li>
      );
  }
}

export function Blocs({ blocs, plan, titrePage }: { blocs: Bloc[]; plan: Plan; titrePage: string }) {
  return blocs.map((bloc) => {
    // Un titre qui répète celui de la page reste pour les lecteurs d'écran seulement.
    const repete = bloc.titre === titrePage;
    return (
      <section key={bloc.cle} className={`bloc ${bloc.forme}${repete ? ' sans-tete' : ''}${bloc.suite ? ' apercu' : ''}`} aria-labelledby={`bloc-${bloc.cle}`}>
        <div className={repete ? 'cache' : 'tete-bloc'}>
          <h2 id={`bloc-${bloc.cle}`}>{bloc.titre}</h2>
          {bloc.suite && (
            <a className="suite fleche" href={bloc.suite}>
              Tout voir<span className="cache"> : {bloc.titre}</span>
            </a>
          )}
        </div>
        <ul>
          {bloc.elements.map((element, i) => <Carte key={i} element={element} bloc={bloc} plan={plan} />)}
        </ul>
      </section>
    );
  });
}
