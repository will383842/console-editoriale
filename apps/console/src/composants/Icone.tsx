/**
 * La famille d'icônes de la console. Même grille (24), même trait, dessinées ici.
 * Une icône accompagne toujours un mot : elle est cachée aux lecteurs d'écran.
 */
const TRACES = {
  // ——— Menu.
  aujourdhui: 'M12 7.5a4.5 4.5 0 1 0 0 9 4.5 4.5 0 0 0 0-9ZM12 2v2M12 20v2M2 12h2M20 12h2M4.9 4.9l1.4 1.4M17.7 17.7l1.4 1.4M4.9 19.1l1.4-1.4M17.7 6.3l1.4-1.4',
  fiches: 'M5 7.5h14a1.5 1.5 0 0 1 1.5 1.5v10a1.5 1.5 0 0 1-1.5 1.5H5A1.5 1.5 0 0 1 3.5 19V9A1.5 1.5 0 0 1 5 7.5ZM6 4.5h12M7.5 12h6M7.5 15.5h9',
  usages: 'M12 21.5s7-6.1 7-11.5a7 7 0 1 0-14 0c0 5.4 7 11.5 7 11.5ZM12 7.5a2.5 2.5 0 1 0 0 5 2.5 2.5 0 0 0 0-5Z',
  sorties: 'M21 3 10.5 13.5M21 3l-6.5 18-4-7.5L3 9.5 21 3Z',
  donnees: 'M12 3c4.4 0 8 1.3 8 3s-3.6 3-8 3-8-1.3-8-3 3.6-3 8-3ZM4 6v6c0 1.7 3.6 3 8 3s8-1.3 8-3V6M4 12v6c0 1.7 3.6 3 8 3s8-1.3 8-3v-6',
  reglages: 'M4 7h9M19 7h1M4 17h1M11 17h9M16 4.5a2.5 2.5 0 1 0 0 5 2.5 2.5 0 0 0 0-5ZM8 14.5a2.5 2.5 0 1 0 0 5 2.5 2.5 0 0 0 0-5Z',
  plus_menu: 'M5 12h.01M12 12h.01M19 12h.01',
  deconnexion: 'M10 4H6a2 2 0 0 0-2 2v12a2 2 0 0 0 2 2h4M15 8l4 4-4 4M19 12H9.5',

  // ——— Types de fiches.
  video: 'M4.5 5h15A1.5 1.5 0 0 1 21 6.5v11a1.5 1.5 0 0 1-1.5 1.5h-15A1.5 1.5 0 0 1 3 17.5v-11A1.5 1.5 0 0 1 4.5 5ZM10 9v6l5-3-5-3Z',
  'article-de-presse': 'M4 4.5h13V18a2 2 0 0 0 2 2H6a2 2 0 0 1-2-2V4.5ZM17 9h3.5v9a1.75 1.75 0 0 1-3.5 0M7.5 8h6v4h-6V8ZM7.5 15.5h6',
  'article-de-blog': 'M13 20h7M4 20l1-4.5L15.5 5a2.1 2.1 0 0 1 3 0l.5.5a2.1 2.1 0 0 1 0 3L8.5 19 4 20ZM13.5 7l3.5 3.5',
  podcast: 'M12 3a3 3 0 0 1 3 3v5a3 3 0 0 1-6 0V6a3 3 0 0 1 3-3ZM5.5 11a6.5 6.5 0 0 0 13 0M12 17.5V21M8.5 21h7',
  interview: 'M4.5 4h8A1.5 1.5 0 0 1 14 5.5v5a1.5 1.5 0 0 1-1.5 1.5H8l-3 2.5V12h-.5A1.5 1.5 0 0 1 3 10.5v-5A1.5 1.5 0 0 1 4.5 4ZM17 9h2.5a1.5 1.5 0 0 1 1.5 1.5v5a1.5 1.5 0 0 1-1.5 1.5H19V20l-3.5-3h-4a1.5 1.5 0 0 1-1.5-1.5',
  photo: 'M4.5 7H8l1.5-2.5h5L16 7h3.5A1.5 1.5 0 0 1 21 8.5v9a1.5 1.5 0 0 1-1.5 1.5h-15A1.5 1.5 0 0 1 3 17.5v-9A1.5 1.5 0 0 1 4.5 7ZM12 9.5a3.5 3.5 0 1 0 0 7 3.5 3.5 0 0 0 0-7Z',
  conference: 'M5 10h14l-1.5 4h-11L5 10ZM8 14l1 7h6l1-7M12 10V6.5M12 3a1.75 1.75 0 1 0 0 3.5A1.75 1.75 0 0 0 12 3Z',
  temoignage: 'M10 7c-3.5.5-5.5 2.7-5.5 6.5V17H10v-5.5H6.5M19.5 7c-3.5.5-5.5 2.7-5.5 6.5V17h5.5v-5.5H16',
  histoire: 'M12 6.5C10 5 7 4.5 3 4.5v13.5c4 0 7 .5 9 2 2-1.5 5-2 9-2V4.5c-4 0-7 .5-9 2ZM12 6.5V20',
  conviction: 'M5 21V4M5 4.5c4-2 7 2 14 0v9.5c-7 2-10-2-14 0',
  chiffre: 'M4 20.5h16M6 17v-5M10.7 17V8.5M15.3 17v-6.5M20 17V4',
  preuve: 'm12 2.5 2.3 1.7 2.9 0 .9 2.7 2.3 1.7-.9 2.7.9 2.8-2.3 1.7-.9 2.7h-2.9L12 20.2l-2.3-1.7H6.8l-.9-2.7-2.3-1.7.9-2.8-.9-2.7 2.3-1.7.9-2.7h2.9L12 2.5ZM8.5 11.5l2.5 2.5 4.5-4.5',
  autre: 'M12 3l2.2 6.8L21 12l-6.8 2.2L12 21l-2.2-6.8L3 12l6.8-2.2L12 3Z',

  // ——— Statuts.
  reserve: 'M4 13.5 6.5 5h11L20 13.5V19H4v-5.5ZM4 13.5h4.5l1.5 2.5h4l1.5-2.5H20',
  a_valider: 'M2.5 12S6 5.5 12 5.5 21.5 12 21.5 12 18 18.5 12 18.5 2.5 12 2.5 12ZM12 9a3 3 0 1 0 0 6 3 3 0 0 0 0-6Z',
  pret: 'M12 3a9 9 0 1 0 0 18 9 9 0 0 0 0-18ZM8 12.3l2.8 2.7L16 9.5',
  allume: 'M9 17.5h6M10 21h4M12 3a6 6 0 0 0-3.5 10.9c.4.3.5.7.5 1.1v2.5h6V15c0-.4.1-.8.5-1.1A6 6 0 0 0 12 3Z',
  archive: 'M4 4.5h16V9H4V4.5ZM5.5 9v10.5h13V9M10 12.5h4',
  retenue: 'M12 3a9 9 0 1 0 0 18 9 9 0 0 0 0-18ZM10 9v6M14 9v6',

  // ——— Niveaux.
  ouvert: 'M6 11h12v9.5H6V11ZM8.5 11V7.5a3.5 3.5 0 0 1 6.7-1.4M12 14.5V17',
  eteint: 'M12 3a9 9 0 1 0 0 18 9 9 0 0 0 0-18ZM8 12h8',
  plus_tard: 'M12 3a9 9 0 1 0 0 18 9 9 0 0 0 0-18ZM12 7.5V12l3 2',
  jamais: 'M6 11h12v9.5H6V11ZM8.5 11V7.5a3.5 3.5 0 0 1 7 0V11M12 14.5V17',

  // ——— Gestes et repères.
  ajouter: 'M12 5v14M5 12h14',
  chercher: 'M11 4a7 7 0 1 0 0 14 7 7 0 0 0 0-14ZM16 16l4.5 4.5',
  modifier: 'M4 20l1-4.5L15.5 5a2.1 2.1 0 0 1 3 0l.5.5a2.1 2.1 0 0 1 0 3L8.5 19 4 20ZM13.5 7l3.5 3.5',
  eteindre: 'M12 3.5V12M7 6.5a7.5 7.5 0 1 0 10 0',
  copier: 'M9 9h11v11H9V9ZM15 9V4H4v11h5',
  dehors: 'M14 4h6v6M20 4l-9 9M18 13.5V20H4V6h6.5',
  suite: 'M5 12h14M13 6l6 6-6 6',
  retour: 'M19 12H5M11 6l-6 6 6 6',
  bas: 'm6 9.5 6 6 6-6',
  rappel: 'M6 16.5V11a6 6 0 0 1 12 0v5.5l1.5 2h-15l1.5-2ZM10 21h4',
  droits: 'M12 3l7.5 3v5.5c0 4.5-3 8-7.5 9.5-4.5-1.5-7.5-5-7.5-9.5V6L12 3ZM12 8v4.5M12 15.8v.1',
  bouclier: 'M12 3l7.5 3v5.5c0 4.5-3 8-7.5 9.5-4.5-1.5-7.5-5-7.5-9.5V6L12 3ZM8.8 12l2.3 2.2 4.1-4.2',
  alerte: 'M12 4 2.8 20h18.4L12 4ZM12 10v4.5M12 17.2v.1',
  info: 'M12 3a9 9 0 1 0 0 18 9 9 0 0 0 0-18ZM12 11v5.5M12 7.7v.1',
  coche: 'm5 12.5 4.5 4.5L19 7.5',
  fermer: 'M6 6l12 12M18 6 6 18',
  filtrer: 'M4 6h16M7 12h10M10 18h4',
  cartes: 'M4 4h6.5v6.5H4V4ZM13.5 4H20v6.5h-6.5V4ZM4 13.5h6.5V20H4v-6.5ZM13.5 13.5H20V20h-6.5v-6.5Z',
  liste: 'M8.5 6H20M8.5 12H20M8.5 18H20M4 6h.01M4 12h.01M4 18h.01',
  calendrier: 'M4 6h16v14H4V6ZM4 10.5h16M8 3.5V8M16 3.5V8',
  versions: 'm12 3 9 4.5-9 4.5-9-4.5L12 3ZM3 12l9 4.5 9-4.5M3 16.5 12 21l9-4.5',
  historique: 'M4 12a8 8 0 1 0 2.5-5.8L4 8.5M4 4v4.5h4.5M12 8v4.5l3 1.5',
  liens: 'M10 14a4 4 0 0 0 5.7 0l3.5-3.5a4 4 0 0 0-5.7-5.7L12 6.3M14 10a4 4 0 0 0-5.7 0l-3.5 3.5a4 4 0 0 0 5.7 5.7l1.5-1.5',
  personne: 'M12 4a4 4 0 1 0 0 8 4 4 0 0 0 0-8ZM4.5 20.5c.6-4 3.5-6 7.5-6s6.9 2 7.5 6',
  equipe: 'M9 4.5a3.5 3.5 0 1 0 0 7 3.5 3.5 0 0 0 0-7ZM2.5 20c.5-3.7 3-5.5 6.5-5.5s6 1.8 6.5 5.5M15.5 4.9a3.5 3.5 0 0 1 0 6.2M18 14.9c2 .8 3.2 2.5 3.5 5.1',
  etiquette: 'M3.5 4.5v7L12.5 20.5l8-8L11.5 3.5h-7a1 1 0 0 0-1 1ZM8 8h.01',
  types: 'M12 3l4.5 7h-9L12 3ZM4 14h6.5v6.5H4V14ZM17 13.7a3.5 3.5 0 1 0 0 7 3.5 3.5 0 0 0 0-7Z',
  appareil: 'M4.5 5h15v11h-15V5ZM2.5 19.5h19',
  cle: 'M8 11.5a4.5 4.5 0 1 0 0 9 4.5 4.5 0 0 0 0-9ZM11.2 12.8 20 4M16.5 7.5 19.5 10.5',
  telephone: 'M7.5 2.5h9A1.5 1.5 0 0 1 18 4v16a1.5 1.5 0 0 1-1.5 1.5h-9A1.5 1.5 0 0 1 6 20V4a1.5 1.5 0 0 1 1.5-1.5ZM11 18.5h2',
  telecharger: 'M12 3.5V15M7 10.5l5 5 5-5M4 20.5h16',
  televerser: 'M12 16V4.5M7 9l5-5 5 5M4 20.5h16',
  restaurer: 'M4 12a8 8 0 1 0 2.5-5.8L4 8.5M4 4v4.5h4.5',
  tableau: 'M3.5 5h17v14h-17V5ZM3.5 10h17M3.5 14.5h17M9.5 5v14',
  fichier: 'M6 3h8l4.5 4.5V21H6V3ZM14 3v4.5h4.5',

  // ——— Supports.
  site: 'M12 3a9 9 0 1 0 0 18 9 9 0 0 0 0-18ZM3 12h18M12 3c2.5 2.5 3.5 5.5 3.5 9s-1 6.5-3.5 9c-2.5-2.5-3.5-5.5-3.5-9S9.5 5.5 12 3Z',
  lettre: 'M3.5 5.5h17v13h-17v-13ZM3.5 7l8.5 6.5L20.5 7',
  support: 'M4 10v4h3.5l8 4.5v-13l-8 4.5H4ZM19 9.5a4 4 0 0 1 0 5M7.5 14l1 5.5H11L10 15.5',
} as const;

export type NomIcone = keyof typeof TRACES;

export function Icone({ nom, taille = 20, className }: { nom: NomIcone; taille?: number; className?: string }) {
  return (
    <svg
      className={className}
      width={taille}
      height={taille}
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth={nom === 'plus_menu' ? 2.6 : 1.7}
      strokeLinecap="round"
      strokeLinejoin="round"
      aria-hidden="true"
      focusable="false"
    >
      <path d={TRACES[nom]} />
    </svg>
  );
}

const TYPES = [
  'video', 'article-de-presse', 'article-de-blog', 'podcast', 'interview', 'photo',
  'conference', 'temoignage', 'histoire', 'conviction', 'chiffre', 'preuve',
] as const;

/** Les icônes des types ajoutés depuis la console. À chaque rang, sa teinte dans `icones.module.css`. */
const AJOUTES = ['etiquette', 'versions', 'personne', 'liens', 'cartes', 'fichier', 'site', 'tableau'] as const satisfies readonly NomIcone[];

/** Le rang d'un type ajouté : tiré de son code, donc toujours le même. `null` pour un type d'origine. */
export function rangTypeAjoute(code: string): number | null {
  if (code === 'autre' || TYPES.some((t) => t === code)) return null;
  let somme = 0;
  for (const lettre of code) somme = (somme * 31 + lettre.codePointAt(0)!) % 9973;
  return somme % AJOUTES.length;
}

export function iconeType(code: string): NomIcone {
  const rang = rangTypeAjoute(code);
  return rang === null ? (TYPES.find((t) => t === code) ?? 'autre') : AJOUTES[rang]!;
}

/** Un support est un nom libre : on reconnaît les plus courants, les autres ont un porte-voix. */
export function iconeSupport(nom: string): NomIcone {
  const n = nom.normalize('NFD').replace(/\p{M}/gu, '').toLowerCase();
  if (/\b(site|web|blog|page)\b/.test(n)) return 'site';
  if (/lettre|mail|courrier|infolettre/.test(n)) return 'lettre';
  if (/presse|journal|magazine|revue/.test(n)) return 'article-de-presse';
  if (/podcast|radio|audio/.test(n)) return 'podcast';
  if (/video|tele|chaine/.test(n)) return 'video';
  return 'support';
}
