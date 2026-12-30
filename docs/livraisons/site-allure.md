# Site public : l'allure (branche `site/allure`)

## Fait
- Accueil court : 2 ou 3 éléments par rubrique, lien « Tout voir ». Presse, interviews, podcasts et vidéos réunis.
- Haut de page : nom, phrase forte (une conviction courte, sinon son titre), photo. Sans donnée, rien.
- Grilles sans trou de 320 à 1920 px, avec 0, 1, 2, 3 ou 12 éléments (essais et captures).
- Une seule fiche : une couverture centrée. Page « À découvrir » pour les types ajoutés.
- Schéma d'export du noyau. Toujours aucun JavaScript, cookie ni ressource d'un autre site.

## Réglages
- Couleur d'accent : `--accent` dans `apps/site/src/app/globals.css` (brique, au lieu du gris ardoise).
- `PHOTO_ACCUEIL` : fichier jpg, png, webp ou avif, 1 Mo au plus. `PHOTO_ALT` : sa description.

## À savoir
- **Changement** : un export invalide arrête la construction (avant : page « en préparation »).
  La spécification §10 dit encore l'inverse : à corriger. Fichier absent ou vide : page neutre, comme avant.
- Une photo mal réglée arrête aussi la construction. Elle n'apparaît pas avec `pnpm dev`.
- Au téléphone, l'accueil masque les extraits quand une rubrique a plusieurs éléments titrés.
- Vitesse mesurée dans Chromium seulement. Pas de PR, pas de fusion, pas de mise en ligne.
