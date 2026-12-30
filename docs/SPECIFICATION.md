# Spécification

## 1. But
Une personne gère ce qu'elle rend public d'elle-même : textes, vidéos, articles de presse, photos, preuves. Rien ne sort sans deux gestes distincts : **valider les mots**, puis **allumer**. Console professionnelle, simple, prête pour des milliers de contenus.

## 2. Trois étages
| Étage | Contenu | Où |
|---|---|---|
| Public | Validé ET allumé | Seul étage qui sort |
| Réserve | Tout le reste | Console, jamais dans l'export public |
| Intime | Famille, santé, argent personnel, épreuves | **Hors de la console.** Un rappel le dit sur chaque formulaire |

## 3. La fiche
Types au départ : vidéo, article de presse, article de blog, podcast, interview, photo, conférence, témoignage, histoire, conviction, chiffre, preuve. La liste vit dans une table : un type s'ajoute depuis la console, sans code.

Rubriques : numéro, type, titre, résumé, source et auteur, date de l'événement, lien, droits (titulaire, usage permis, pièce, date de fin, contenu de tiers), personnes citées avec accord, publics, étiquettes, niveau, verrous, dépendances, réponses requises, signal, risque, supports, dates prévues, usages, historique.

**Image** : chaque version du texte peut porter une image (`Version.image`, empreinte SHA-256). Voir la section 8 bis.

**Numéro** : `TYPE-0001`, donné une fois, jamais changé, jamais réutilisé, même après archivage. Un numéro importé (par exemple `A-01`) est gardé tel quel. Le numéro ne dit jamais le niveau.

## 4. Verrous et niveaux
Niveaux : `ouvert`, `eteint`, `plus_tard`, `jamais`. On change d'un cran à la fois, dans cet ordre. Une fiche allumée s'éteint avant de passer à `plus_tard` ou `jamais`.

- **Ajouter** : la fiche entre en réserve, non validée, éteinte.
- **Modifier le texte public** : crée une version « en attente ». La dernière version validée reste la version publique si la fiche est allumée.
- **Valider les mots** : le propriétaire fige une version. Rien ne sort. La validation porte sur le numéro de version affiché : si le texte a changé entre-temps, elle est refusée.
- **Allumer** : propriétaire seulement. Refusé, avec la liste complète des raisons, si :
  1. le niveau est `jamais` (aucun bouton n'est montré) ;
  2. aucune version validée ;
  3. une dépendance est éteinte ou absente ;
  4. une réponse requise n'est pas validée ;
  5. contenu de tiers sans droits remplis, ou droits expirés ;
  6. une personne citée sans accord ;
  7. niveau `plus_tard` sans double confirmation, la seconde un autre jour calendaire (heure de Paris), au plus 7 jours après la première ;
  8. un autre allumage date de moins de 14 jours, sauf dans un lancement groupé ouvert par le propriétaire.
  Avant de confirmer : l'avertissement « Ce qu'éteindre ne retire pas » (presse, mémoire des moteurs, archives, assistants d'IA, captures d'écran).
- **Éteindre** : immédiat, toujours possible. Affiche les endroits à nettoyer et les fiches allumées qui en dépendent. Ces fiches ne s'éteignent pas seules, mais sont signalées et **sortent de l'export** tant que la dépendance est éteinte.
- **Programmer** : un simple rappel. Le jour venu, rien ne s'allume.
- **Revenir en arrière** : l'ancienne version devient une nouvelle version en attente, à valider de nouveau.
- **Archiver** : retire des listes. Aucune suppression définitive. Impossible si la fiche est allumée.
- **Lancement groupé** : le propriétaire choisit des fiches ; toutes passent ou aucune ; les dépendances internes au groupe comptent comme allumées. Le groupe ne lève que la règle 8.

Le temps est toujours passé en paramètre aux règles (jamais d'horloge cachée).

## 5. Rôles
- **propriétaire** : tout ; lui seul valide, allume, éteint, change un niveau, gère les comptes, exporte tout, restaure.
- **assistant** : ajoute et prépare. Ne voit pas les niveaux `plus_tard` et `jamais`, ni les risques et réponses, sauf fiche partagée avec lui.
- **lecteur** : l'aperçu de l'export public, rien d'autre.
Une fiche invisible répond comme une fiche inexistante (404), y compris dans la recherche, les dépendances et les compteurs.

## 6. Écrans
1. **Aujourd'hui** (`/`) : UNE prochaine action en grand, avec son bouton. Quand rien ne presse, elle nomme la fiche dont le texte est à écrire : d'abord celle qu'une fiche prête attend. Puis les compteurs (à retirer, retenues, rappels, droits qui expirent sous 60 jours). Puis le chemin « en réserve → à valider → prêtes → allumées » avec les nombres. Puis des listes de 3 lignes au plus ; « Tout voir » (`/?voir=…`) montre la liste entière. Une fiche n'apparaît qu'une fois dans les listes. En bas : prochaine date d'allumage possible, dernière sauvegarde.
2. **Fiches** (`/bibliotheque`) : cartes ou liste (`?vue=liste`), recherche plein texte sans accents, pastilles par statut et par type avec leur nombre, filtres rares repliés (public, niveau, étiquette, ordre), pagination côté serveur, Ajouter.
3. **Une fiche** (`/fiches/[numero]`) : le texte public d'abord, comme un lecteur le verra. À côté, le chemin (écrite, validée, allumée), ce qui bloque écrit en clair, et UN bouton principal. « Éteindre » est toujours visible sur une fiche allumée. Niveau, rappel, partage, archive, versions et historique sont repliés. Ajouter : le type par tuiles, le titre, le texte ; le reste sous « Ajouter des précisions ».
4. **Où c'est sorti** (`/usages`) : liens par support, « tiers, non maîtrisé », marquer comme retiré.
5. **Préparer une sortie** (`/sorties`) : un support choisi, seulement l'exportable ; Copier ; « C'est publié » crée l'usage.
6. **Import, export, sauvegarde** (`/donnees`).
7. **Réglages** (`/reglages`) : comptes, types, étiquettes, double facteur.

Menu à gauche sur ordinateur, toujours à l'écran. Au téléphone, barre en bas : cinq cases au plus, la fin sous « Plus ».

**Identité visuelle** (jetons dans `apps/console/src/app/globals.css`) : fond clair chaud, encre foncée, UN accent outremer, le jaune lampe réservé à ce qui est allumé, une couleur par statut, une teinte douce et une icône par type. Thème clair, et thème sombre qui suit le système. Titres en Bricolage Grotesque, texte en Manrope, hébergées localement. Icônes et dessins SVG dans le dépôt. Un statut est toujours écrit, jamais dit par la seule couleur. États vides utiles : un dessin, une phrase, un bouton.

## 7. Export public
Format `ExportPublic` (voir `types.ts`). Construit par **liste blanche** : aucun champ de réserve, aucun titre ni numéro de fiche éteinte. Contrôlé par Zod en mode strict à l'écriture et à la lecture. Ordre stable.

## 8. Données
SQLite (WAL, clés étrangères actives), un fichier dans `DONNEES_DIR` (défaut `./donnees`, ignoré par Git). Migrations SQL numérotées, appliquées au démarrage dans une transaction, avec sauvegarde avant.
- Sauvegarde après chaque changement (au plus une par minute, 50 gardées), par l'API de sauvegarde de SQLite.
- Copie chiffrée à la demande : AES-256-GCM, clé dérivée par scrypt d'une phrase que seul le propriétaire connaît, jamais enregistrée.
- Restauration : vérifie l'intégrité et la version, sauvegarde l'état actuel d'abord, puis remplace.
- Export complet en JSON ouvert et import du même format, sans perte. Import du format « activation v4 » (`docs/exemples/activation-v4.json`) avec aperçu avant écriture. **Un import n'allume jamais rien** : tout ce qui arrive est éteint. Une validation importée n'est gardée que si le propriétaire le coche.

## 8 bis. Images
- L'image appartient à une version : l'ajouter, la remplacer ou la retirer crée une version en attente. Changer le texte garde l'image. Revenir en arrière reprend l'ancienne image.
- Les octets vivent dans SQLite (table `images`) : sauvegardes, copie chiffrée et restauration les prennent. Une image ne se modifie pas et ne s'efface pas.
- Entrée : JPEG, PNG, WebP, AVIF reconnus par leur contenu ; 12 Mo et 50 millions de pixels au plus ; première image d'une animation. Tout est réencodé en WebP (2000 px au plus, qualité 82, vignette de 480 px), sans aucune information cachée. L'original n'est pas gardé.
- 40 Mo d'images et vignettes au plus en tout. Deux traitements en même temps au plus.
- Lecture par `/images/[empreinte]` seulement : session exigée, fiche visible pour le rôle (lecteur : contenu exportable), sinon le même « introuvable ». Rien en cache.
- L'export complet emporte les images (`images`, en base64). L'export public n'en contient aucune.

## 9. Sécurité
Premier démarrage : création du compte propriétaire, protégée par un code affiché dans le terminal du serveur. Mots de passe scrypt (12 caractères au moins), sessions en base (jeton haché), cookie httpOnly + SameSite=Strict, limite d'essais, double facteur TOTP avec codes de secours. En-têtes stricts (CSP avec nonce, frame-ancestors 'none', noindex). Contrôle de l'origine sur toute écriture. Liens acceptés : `https:` et `http:` seulement. Écoute sur 127.0.0.1 par défaut.

## 10. Site public
Next.js, statique. Lit `EXPORT_PUBLIC` (chemin d'un fichier). Fichier absent ou vide : page neutre « Site en préparation », `noindex`. Fichier invalide : la construction s'arrête, le site en ligne ne change pas. Aucun texte de marque dans le code. Blocs par type, chacun invisible s'il est vide. Données structurées, sitemap et indexation seulement si `SITE_INDEXABLE=oui` et contenu non vide. Aucun traceur, aucun cookie. LCP ≤ 1,8 s au téléphone, CLS 0.
