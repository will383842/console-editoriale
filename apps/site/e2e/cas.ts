// Les constructions d'essai. Tout est fictif.
const NOM = 'Camille Exemple';
const URL_SITE = 'https://exemple.test';
const avecNom = { SITE_INDEXABLE: 'oui', SITE_URL: URL_SITE, NOM_AFFICHE: NOM };
const PHOTO = { PHOTO_ACCUEIL: 'essais/photo-fictive.png', PHOTO_ALT: 'Silhouette fictive' };

export const CAS = {
  vide: { port: 4101, env: { SITE_INDEXABLE: 'oui', SITE_URL: URL_SITE, NOM_AFFICHE: NOM } },
  une: { port: 4102, env: { SITE_INDEXABLE: 'non', SITE_URL: URL_SITE, NOM_AFFICHE: NOM } },
  complet: {
    port: 4103,
    env: {
      SITE_INDEXABLE: 'oui', SITE_URL: URL_SITE, NOM_AFFICHE: NOM,
      CONTACT_ADRESSE: 'contact@exemple.test',
      MENTIONS_LEGALES: 'Éditrice du site : Camille Exemple, personne fictive.\n\nHébergeur : société fictive.',
    },
  },
  balises: { port: 4105, env: { SITE_INDEXABLE: 'oui', SITE_URL: URL_SITE, NOM_AFFICHE: '<b>Camille</b> Exemple' } },
  // Le même nombre d'éléments dans chaque rubrique (0 est le cas « vide »).
  n1: { port: 4106, env: avecNom },
  n2: { port: 4107, env: avecNom },
  n3: { port: 4108, env: avecNom },
  n12: { port: 4109, env: avecNom },
  photo: { port: 4110, donnees: 'n3', env: { ...avecNom, ...PHOTO } },
  'une-photo': { port: 4111, donnees: 'une', env: { ...avecNom, ...PHOTO } },
  // Sans nom, sans conviction : rien n'est inventé pour remplir.
  'sans-nom': { port: 4112, donnees: 'n1', env: { SITE_URL: URL_SITE } },
} satisfies Record<string, { port: number; env: Record<string, string>; donnees?: string }>;

export type NomCas = keyof typeof CAS;
export const adresse = (cas: NomCas) => `http://127.0.0.1:${CAS[cas].port}`;
