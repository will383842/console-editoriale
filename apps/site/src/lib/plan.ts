// Quelles pages et quels blocs existent. Une page ou un bloc sans contenu n'est pas créé.
import type { Reglages } from './reglages.ts';
import type { Element, PublicVise } from './schema.ts';

/** « liste » : texte entier ; « originaux » : extrait et lien ; « titres » : liens vers les articles. */
export type Forme = 'liste' | 'originaux' | 'titres' | 'chiffres' | 'citations';

export interface Bloc {
  cle: string;
  titre: string;
  forme: Forme;
  elements: Element[];
  /** Page qui montre tout le bloc. */
  suite?: string;
}

export interface Vedette {
  phrase: string;
  element: Element;
  suite: { chemin: string; titre: string };
}

export interface Page {
  chemin: string;
  genre: 'accueil' | 'rubrique' | 'public' | 'article' | 'contact' | 'mentions';
  titre: string;
  blocs: Bloc[];
  article?: Element;
  /** Accueil : la phrase forte, tirée d'une conviction. */
  vedette?: Vedette;
  /** Jamais indexée, absente du sitemap. */
  horsIndex?: boolean;
}

export interface Plan {
  enPreparation: boolean;
  pages: Page[];
  menu: { chemin: string; titre: string }[];
  publics: { chemin: string; titre: string }[];
  adresseArticle: Map<Element, string>;
}

const ascii = (texte: string) =>
  texte.normalize('NFD').replace(/\p{M}/gu, '').toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-+|-+$/g, '');

const ALIAS: Record<string, string> = {
  presse: 'article-de-presse', 'article-presse': 'article-de-presse',
  blog: 'article-de-blog', 'article-blog': 'article-de-blog', article: 'article-de-blog',
};
export const famille = (type: string) => {
  const cle = ascii(type);
  return ALIAS[cle] ?? cle;
};

interface Modele { cle: string; titre: string; forme: Forme; types: string[] }

const RUBRIQUES: { chemin: string; titre: string; blocs: Modele[] }[] = [
  {
    chemin: '/parcours/', titre: 'Parcours et convictions',
    blocs: [
      { cle: 'histoire', titre: 'Parcours', forme: 'liste', types: ['histoire'] },
      { cle: 'conviction', titre: 'Convictions', forme: 'citations', types: ['conviction'] },
      { cle: 'chiffre', titre: 'En chiffres', forme: 'chiffres', types: ['chiffre'] },
      { cle: 'preuve', titre: 'Preuves', forme: 'liste', types: ['preuve'] },
      { cle: 'temoignage', titre: 'Témoignages', forme: 'citations', types: ['temoignage'] },
      { cle: 'photo', titre: 'Photos', forme: 'liste', types: ['photo'] },
    ],
  },
  {
    chemin: '/presse/', titre: 'Presse',
    blocs: [
      { cle: 'article-de-presse', titre: 'Articles de presse', forme: 'originaux', types: ['article-de-presse'] },
      { cle: 'interview', titre: 'Interviews', forme: 'originaux', types: ['interview'] },
      { cle: 'podcast', titre: 'Podcasts', forme: 'originaux', types: ['podcast'] },
      { cle: 'video', titre: 'Vidéos', forme: 'originaux', types: ['video'] },
    ],
  },
  {
    chemin: '/prises-de-parole/', titre: 'Prises de parole',
    blocs: [{ cle: 'conference', titre: 'Conférences', forme: 'liste', types: ['conference'] }],
  },
  {
    chemin: '/articles/', titre: 'Articles',
    blocs: [{ cle: 'article-de-blog', titre: 'À lire', forme: 'titres', types: ['article-de-blog'] }],
  },
];

/** À l'accueil : peu d'éléments par rubrique, dans cet ordre. La page complète montre tout. */
const ACCUEIL: [cle: string, combien: number][] = [
  ['conviction', 2], ['chiffre', 3], ['histoire', 2], ['article-de-blog', 3], ['presse', 3],
  ['conference', 2], ['temoignage', 2], ['preuve', 2], ['photo', 2], ['autres', 3],
];
/** À l'accueil, ces blocs n'en font qu'un. */
const PRESSE = ['article-de-presse', 'interview', 'podcast', 'video'];

/** Une conviction courte en entier, sinon le titre d'une conviction. Jamais un texte inventé ou coupé. */
function choisirPhrase(convictions: Element[]): { element: Element; phrase: string } | null {
  const plat = (texte: string) => texte.replace(/\s+/g, ' ').trim();
  for (const element of convictions) {
    const phrase = plat(element.texte);
    if (phrase && phrase.length <= 240) return { element, phrase };
  }
  for (const element of convictions) {
    const phrase = plat(element.titre ?? '');
    if (phrase && phrase.length <= 140) return { element, phrase };
  }
  return null;
}

const PUBLICS: Record<PublicVise, [chemin: string, titre: string]> = {
  medias: ['/pour/medias/', 'Médias'],
  dirigeants: ['/pour/dirigeants/', 'Dirigeants'],
  grand_public: ['/pour/grand-public/', 'Grand public'],
};

/** Du plus récent au plus ancien ; sans date à la fin ; sinon ordre de l'export. */
const recents = (elements: Element[]) => [...elements].sort((a, b) => (b.date ?? '').localeCompare(a.date ?? ''));

function blocsDe(modeles: Modele[], elements: Element[]): Bloc[] {
  return modeles
    .map(({ cle, titre, forme, types }) => ({
      cle, titre, forme, elements: recents(elements.filter((e) => types.includes(famille(e.type)))),
    }))
    .filter((bloc) => bloc.elements.length > 0);
}

export function construirePlan(elements: Element[], reglages: Reglages): Plan {
  const enPreparation = elements.length === 0;
  const modeles = RUBRIQUES.flatMap((r) => r.blocs);
  const connus = new Set(modeles.flatMap((m) => m.types));
  const autres = recents(elements.filter((e) => !connus.has(famille(e.type))));
  const blocAutres: Bloc[] = autres.length ? [{ cle: 'autres', titre: 'À découvrir', forme: 'liste', elements: autres }] : [];

  const adresseArticle = new Map<Element, string>();
  const prises = new Set<string>();
  // Dans l'ordre de l'export, qui est stable : une adresse ne change pas quand on change une date.
  for (const e of elements.filter((x) => famille(x.type) === 'article-de-blog')) {
    const base = ascii(e.numero).slice(0, 60) || 'article';
    let nom = base;
    for (let n = 2; prises.has(nom); n++) nom = `${base}-${n}`;
    prises.add(nom);
    adresseArticle.set(e, `/articles/${nom}/`);
  }

  const rubriques: Page[] = [
    ...RUBRIQUES.map((r): Page => ({
      chemin: r.chemin, genre: 'rubrique', titre: r.titre, blocs: blocsDe(r.blocs, elements),
    })),
    { chemin: '/decouvrir/', genre: 'rubrique' as const, titre: 'À découvrir', blocs: blocAutres },
  ].filter((page) => page.blocs.length > 0);

  const tousLesBlocs: Bloc[] = rubriques.flatMap((page) => page.blocs.map((bloc) => ({ ...bloc, suite: page.chemin })));
  const presse = recents(elements.filter((e) => PRESSE.includes(famille(e.type))));
  if (presse.length) tousLesBlocs.push({ cle: 'presse', titre: 'Presse', forme: 'originaux', elements: presse, suite: '/presse/' });

  const convictions = tousLesBlocs.find((b) => b.cle === 'conviction');
  const choix = choisirPhrase(convictions?.elements ?? []);
  const vedette: Vedette | undefined = convictions && choix
    ? { ...choix, suite: { chemin: '/parcours/', titre: 'Parcours et convictions' } }
    : undefined;

  const accueil: Page = {
    chemin: '/', genre: 'accueil', titre: enPreparation ? 'Site en préparation' : 'Accueil', vedette,
    blocs: ACCUEIL.flatMap(([cle, combien]) =>
      tousLesBlocs
        .filter((b) => b.cle === cle)
        .map((b) => ({ ...b, elements: b.elements.filter((e) => e !== vedette?.element).slice(0, combien) }))
        .filter((b) => b.elements.length > 0)),
  };

  const publics: Page[] = (Object.keys(PUBLICS) as PublicVise[])
    .map((cle): Page => {
      const vises = elements.filter((e) => e.publics.includes(cle));
      const [chemin, titre] = PUBLICS[cle];
      return {
        chemin, titre, genre: 'public', horsIndex: true,
        blocs: [...blocsDe(modeles, vises), ...blocAutres.map((b) => ({ ...b, elements: autres.filter((e) => e.publics.includes(cle)) }))]
          .filter((bloc) => bloc.elements.length > 0),
      };
    })
    .filter((page) => page.blocs.length > 0);

  const articles: Page[] = [...adresseArticle].map(([article, chemin]) => ({
    chemin, genre: 'article', titre: article.titre ?? 'Article', blocs: [], article,
  }));

  const annexes: Page[] = [];
  if (reglages.contact && !enPreparation) annexes.push({ chemin: '/contact/', genre: 'contact', titre: 'Contact', blocs: [] });
  if (reglages.mentions) annexes.push({ chemin: '/mentions-legales/', genre: 'mentions', titre: 'Mentions légales', blocs: [] });

  const resume = ({ chemin, titre }: Page) => ({ chemin, titre });
  return {
    enPreparation,
    pages: [accueil, ...rubriques, ...articles, ...publics, ...annexes],
    menu: [...rubriques, ...annexes.filter((p) => p.genre === 'contact')].map(resume),
    publics: publics.map(resume),
    adresseArticle,
  };
}
