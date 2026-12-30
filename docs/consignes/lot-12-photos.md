# Lot 12 : les vraies images dans la console

Branche `lot/photos` (elle existe, avec cette consigne). Aujourd'hui une fiche « photo » n'a que du texte. On veut VOIR la photo : dans la fiche, dans la grille, et la retrouver dans chaque copie.

## Conception retenue
1. **L'image appartient à une version**, comme le texte : `Version.image?: string | null` = empreinte SHA-256 (64 caractères hexadécimaux) du fichier enregistré. Absent vaut `null` (les fichiers déjà exportés restent lisibles). Ajouter, remplacer ou retirer l'image crée une version EN ATTENTE, à valider, comme un changement de texte. Changer le texte garde l'image ; revenir en arrière reprend l'image de l'ancienne version. Valider fige texte ET image ensemble. Donc une fiche allumée garde son image validée tant que la nouvelle n'est pas validée. Toute image va avec tout type de fiche.
   Une fiche photo peut avoir une image sans texte public : garde la règle actuelle pour ce qui est validable, sauf si elle rend la photo impossible à valider ; dans ce cas, une version avec image et sans texte est validable. Dis ton choix dans `docs/DECISIONS.md`.
2. **Les octets vivent dans SQLite**, table `images` (empreinte clé primaire, octets de l'image, octets de la vignette, largeur, hauteur, poids, créée le), migration `003-images.sql` : versions gagne `image` avec clé étrangère. Raison : sauvegardes, copie chiffrée et restauration les prennent sans code en plus. Une image jamais effacée tant qu'une version la cite ; il n'y a pas d'effacement dans ce lot.
3. **Tout est réencodé à l'entrée** par `sharp` (même version exacte que `apps/site`) : orientation appliquée, 2000 px au plus sur le grand côté, WebP qualité 82, plus une vignette de 480 px. Aucune information cachée gardée (lieu, appareil, auteur). L'original n'est jamais gardé, et l'écran le dit.
   Entrée : JPEG, PNG, WebP, AVIF, reconnus par leur CONTENU ; 12 Mo au plus ; 50 millions de pixels au plus (`limitInputPixels`) ; première image d'une animation. SVG, HEIC, PDF : refusés avec une phrase simple. Un fichier abîmé donne une phrase, jamais une page d'erreur.
   Total des images : 40 Mo au plus, sinon refus clair (constante dans `LIMITES`) : une copie chiffrée doit rester restaurable par l'écran (60 Mo). Deux traitements d'image en même temps au plus.
4. **Lecture** : `GET /images/[empreinte]` et `?taille=vignette`. Session exigée ; réponse seulement si une version d'une fiche VISIBLE pour ce rôle cite cette image, sinon 404 identique à une image inconnue. Le lecteur ne voit que les images d'éléments exportables. `Cache-Control: private, no-store`, `nosniff`, `Content-Type: image/webp`, `Content-Security-Policy: default-src 'none'`. Pas d'optimiseur Next (il met en cache sans session).
5. **Export complet et import** : clé facultative `images` : `[{ empreinte, webp }]` en base64. Le fichier sans images reste lu. À l'import, chaque image repasse par le même contrôle et le même réencodage que l'écran, et la version pointe vers la nouvelle empreinte ; une empreinte citée mais absente du fichier est une erreur d'aperçu. L'aperçu dit combien d'images arrivent. Le fichier importé peut contenir du JPEG ou du PNG : c'est `octets` qui compte, pas l'extension ; nomme donc le champ `octets` plutôt que `webp`. Accorde les limites (import 20 Mo aujourd'hui) avec 40 Mo d'images, sans dépasser l'envoi maximal de Next. Un import n'allume toujours rien.
   `packages/donnees` reste sans SQLite ni sharp : il contrôle la forme, la console traite l'image.
6. **Export public** : INCHANGÉ. Aucune image, aucune empreinte. Un essai le garde. (Le site public gère sa photo à part.)

## Écrans
- **Ajouter / Modifier** : une zone « Ajouter une image » (glisser, choisir, appareil photo au téléphone), avec l'aperçu avant l'envoi. Elle vient juste après le type, et en premier pour le type photo. Poids et format sont vérifiés avant l'envoi, puis au serveur. Le texte saisi n'est jamais perdu après un refus. Marche au clavier et sans JavaScript (champ de fichier simple). « Retirer l'image » demande une version en attente, rien ne s'efface.
- **Une fiche** : l'image en grand au-dessus du texte, proportions gardées, sans saut de page (largeur et hauteur écrites). Deux versions différentes : on voit laquelle est validée et laquelle attend. Bouton « Télécharger l'image » pour le propriétaire et l'assistant qui voit la fiche.
- **Fiches** : dans la grille, la vignette remplace l'icône ; dans la liste, petite vignette. Chargement différé. Aucune image : rien ne change.
- **Préparer une sortie** : l'image validée d'une fiche exportable s'affiche, avec « Télécharger l'image ».
- Texte alternatif : le titre public s'il existe, sinon le titre. Dans la grille, où le titre est déjà écrit, alternative vide.
- L'envoi d'un assistant reste limité à 2 Mo par le garde-fou actuel : écris-le à l'écran AVANT l'envoi, ne lève pas la limite.

## Interdits
Pas d'adresse d'image extérieure, pas de service tiers, pas de reconnaissance de visage, pas de recadrage ni retouche. Aucune règle de verrou affaiblie, aucun essai supprimé ou assoupli. Dépôt PUBLIC : images d'essai fabriquées par le code (aplats, dégradés, formes), aucune photo de personne, aucun nom réel ; les exemples sont « Camille Exemple » et `exemple.test`.

## Essais exigés
- Unitaires : information cachée (position GPS dans l'EXIF) absente après l'entrée ; image tournée remise droite ; faux JPEG, SVG, image énorme en pixels, fichier vide refusés ; total dépassé ; version en attente ; retour en arrière ; valider fige l'image ; aller-retour export complet et import ; ancien fichier sans images ; empreinte absente ; export public sans image.
- Droits : assistant devant une fiche « plus tard », lecteur, personne sans session : 404 ou connexion, jamais l'image.
- Migration d'une base existante, copie chiffrée puis restauration, restauration d'une copie d'AVANT la migration 003.
- Par l'écran (`e2e/photos-*.spec.ts`) : ajouter une photo, la voir en grille, valider, remplacer, retrouver l'ancienne ; refus sans perte de texte ; téléphone 390 px, sombre, zéro défaut axe.
- Docker et Windows : `sharp` présent dans la sortie autonome (`.next/standalone`), prouvé par un démarrage réel.

## Méthode
1. Lis `docs/SPECIFICATION.md`, `docs/DECISIONS.md`, `packages/noyau/src/types.ts`, `apps/console/src/serveur/{fiches,restauration,envois}.ts`, `fiches/saisie.ts`.
2. Essais d'abord, petits commits poussés sur `lot/photos`. Pas de PR. Aucune autre branche, sauf `captures/photos` (sans parent) avec 8 captures parlantes.
3. REGARDE tes captures (1280 et 390, clair et sombre), corrige, au moins deux passages.
4. `pnpm verifier`, `pnpm build`, `pnpm e2e` complets. Dis exactement ce qui n'est pas vert.
5. Mets à jour `docs/SPECIFICATION.md` et `docs/DECISIONS.md`, puis écris `docs/livraisons/lot-12.md` (une page : fait, choix, faiblesses connues).
