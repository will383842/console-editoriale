// Les constructions d'essai. Tout est fictif.
const NOM = 'Camille Exemple';
const URL_SITE = 'https://exemple.test';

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
  hostile: { port: 4104, env: { SITE_INDEXABLE: 'oui', SITE_URL: URL_SITE, NOM_AFFICHE: NOM } },
  balises: { port: 4105, env: { SITE_INDEXABLE: 'oui', SITE_URL: URL_SITE, NOM_AFFICHE: '<b>Camille</b> Exemple' } },
} satisfies Record<string, { port: number; env: Record<string, string> }>;

export type NomCas = keyof typeof CAS;
export const adresse = (cas: NomCas) => `http://127.0.0.1:${CAS[cas].port}`;
