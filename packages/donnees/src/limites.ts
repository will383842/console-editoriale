/** Limites communes : au-delà, on refuse au lieu de saturer la mémoire. */
export const LIMITES = {
  /** Taille d'un fichier lu ou écrit, en octets. */
  octets: 64 * 1024 * 1024,
  /** Taille d'un contenu à chiffrer : une base entière peut y tenir. */
  copie: 256 * 1024 * 1024,
  /** Toutes les images et leurs vignettes : au-delà, une copie chiffrée ne se restaurerait plus par l'écran. */
  images: 40 * 1024 * 1024,
  /** Une image reçue, avant réencodage. */
  image: 12 * 1024 * 1024,
  /** Points d'une image reçue : au-delà, la décoder saturerait la mémoire. */
  pixels: 50_000_000,
  fiches: 50_000,
  /** Partie chiffrée d'un numéro `TYPE-0001` importé : au-delà, toute la suite serait décalée. */
  rang: 999_999,
  versions: 1000,
  usages: 200_000,
  journal: 500_000,
  types: 200,
  reglages: 500,
  /** Profondeur d'un JSON libre. */
  profondeur: 20,
  /** Nombre d'erreurs rendues : les suivantes sont comptées, pas listées. */
  erreurs: 100,
} as const;
