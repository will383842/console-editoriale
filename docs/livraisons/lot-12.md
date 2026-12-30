# Lot 12 : les vraies images dans la console

Branche `lot/photos`. Pas de PR. Captures (8) sur la branche `captures/photos`.

## Vert, sur le code final
- `pnpm verifier` : noyau 163, données 139, console 250, site 59, outils 19.
- `pnpm build`.
- `pnpm e2e` complet : console 242 réussis, 2 ignorés ; site 99 réussis, 7 ignorés. Aucun échec.
- Images Docker (`essai:image`) : réussi, avec une photo envoyée dans le conteneur. Lancé avant les deux dernières retouches d'écran.
- À pleine charge (38,7 Mo d'images, essai temporaire non gardé) : export complet 51,7 Mo, aperçu d'import dans la même base, copie chiffrée 39,1 Mo, restauration préparée.

## Pas prouvé
- **Windows** : aucun essai ici. Une étape a été ajoutée dans `images.yml` (`sharp` se charge depuis la sortie autonome). Elle ne tournera que sur une PR ou sur `main`.
- **Vrai téléphone** : appareil photo et photos HEIC d'un iPhone non essayés. Le glisser-déposer est essayé avec un faux événement.

## Fait
- `Version.image` dans `types.ts` (**contrat changé : à écrire dans la description de la PR**). Migration `003-images.sql`.
- Entrée réencodée par `sharp` 0.35.6 : orientation, 2000 px, WebP 82, vignette 480, aucune information cachée.
- Lecture par `/images/[empreinte]`, selon la session et le rôle.
- Export complet et import avec les images. Export public inchangé.
- Écrans : ajouter et modifier (même sans JavaScript), fiche, grille, liste, préparer une sortie.

## Choix
Ils sont dans `docs/DECISIONS.md`, points 12 à 24. À lire surtout :
- une image seule, sans texte, se valide ;
- sans JavaScript, les pages Ajouter et Modifier passent à `Referrer-Policy: same-origin` ;
- l'import monte de 20 à 60 Mo.

Deux essais existants ont changé, sans être assouplis : la limite d'import attendue (`reglages-donnees.spec.ts`) et un chemin ajouté (`proxy.test.ts`).

## Faiblesses connues
- **Disque** : 50 sauvegardes gardées, chacune avec les images. Jusqu'à 2 Go environ.
- Une photo allumée sans texte sort dans l'export public avec un texte vide. Le rendu du site dans ce cas n'est pas vérifié.
- Avec 40 Mo d'images et beaucoup de texte, l'export complet peut dépasser 60 Mo : l'import par l'écran le refuse. La copie chiffrée reste la voie sûre, tant qu'elle tient sous 60 Mo.
- Importer dans une autre console réencode chaque image : une petite perte de qualité à chaque passage.
- Pour le lecteur, chaque image demandée relit toutes les fiches. Lent avec des milliers de fiches.
- Le message « Aucune version du texte n'est validée » reste écrit ainsi pour une image seule.
