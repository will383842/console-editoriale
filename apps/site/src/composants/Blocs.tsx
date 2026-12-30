import type { Bloc, Plan } from '../lib/plan.ts';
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

/** Sur une page qui renvoie ailleurs (l'accueil), un long texte est résumé. */
function Corps({ element, bloc }: { element: Element; bloc: Bloc }) {
  if (bloc.suite && element.texte.length > 300) return <p>{extrait(element.texte, 220)}</p>;
  return <Texte texte={element.texte} />;
}

function Carte({ element, bloc, plan }: { element: Element; bloc: Bloc; plan: Plan }) {
  const titre = element.titre;
  switch (bloc.forme) {
    case 'chiffres':
      return (
        <li className="carte chiffre">
          {titre && <p className="grand">{titre}</p>}
          <Corps element={element} bloc={bloc} />
        </li>
      );
    case 'citations':
      return (
        <li className="carte citation">
          {titre && <h3>{titre}</h3>}
          <Corps element={element} bloc={bloc} />
          <Meta element={element} />
          <LienOriginal element={element} libelle="Voir la source" />
        </li>
      );
    case 'originaux':
      // Presse : un début de texte et le lien, jamais le texte entier.
      return (
        <li className="carte">
          <Meta element={element} />
          {titre && <h3>{titre}</h3>}
          <p>{extrait(element.texte)}</p>
          <LienOriginal element={element} libelle={ORIGINAL[bloc.cle] ?? 'Lire l’original'} />
        </li>
      );
    case 'titres':
      return (
        <li className="carte">
          <Meta element={element} />
          <h3><a href={plan.adresseArticle.get(element)}>{titre ?? extrait(element.texte, 80)}</a></h3>
          <p>{extrait(element.texte)}</p>
        </li>
      );
    default:
      return (
        <li className="carte">
          <Meta element={element} />
          {titre && <h3>{titre}</h3>}
          <Corps element={element} bloc={bloc} />
          <LienOriginal element={element} libelle="Voir la source" />
        </li>
      );
  }
}

export function Blocs({ blocs, plan }: { blocs: Bloc[]; plan: Plan }) {
  return blocs.map((bloc) => (
    <section key={bloc.cle} className={`bloc ${bloc.forme}`} aria-labelledby={`bloc-${bloc.cle}`}>
      <div className="tete-bloc">
        <h2 id={`bloc-${bloc.cle}`}>{bloc.titre}</h2>
        {bloc.suite && (
          <a className="suite" href={bloc.suite}>
            Tout voir<span className="cache"> : {bloc.titre}</span>
          </a>
        )}
      </div>
      <ul>
        {bloc.elements.map((element, i) => <Carte key={i} element={element} bloc={bloc} plan={plan} />)}
      </ul>
    </section>
  ));
}
