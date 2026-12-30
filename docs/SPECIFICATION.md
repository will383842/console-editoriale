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
1. **Aujourd'hui** (`/`) : allumé, à valider, rappels du jour, droits qui expirent sous 60 jours, prochaine date d'allumage possible.
2. **Bibliothèque** (`/bibliotheque`) : recherche plein texte sans accents, filtres (type, statut, public, niveau, étiquette), pagination côté serveur, Ajouter.
3. **Fiche** (`/fiches/[numero]`) : modifier, valider, allumer, éteindre, programmer, versions, historique. Ce qui bloque est écrit en clair, en haut.
4. **Où c'est sorti** (`/usages`) : liens par support, « tiers, non maîtrisé », marquer comme retiré.
5. **Préparer une sortie** (`/sorties`) : un support choisi, seulement l'exportable ; Copier ; « C'est publié » crée l'usage.
6. **Import, export, sauvegarde** (`/donnees`).
7. **Réglages** (`/reglages`) : comptes, types, étiquettes, double facteur.

Menu à gauche sur ordinateur, barre en bas au téléphone. Fonds clairs, texte foncé, police Manrope hébergée localement, neutres seulement, une variable CSS `--accent` (gris ardoise par défaut). Statuts toujours écrits, jamais dits par la seule couleur. États vides utiles.

## 7. Export public
Format `ExportPublic` (voir `types.ts`). Construit par **liste blanche** : aucun champ de réserve, aucun titre ni numéro de fiche éteinte. Contrôlé par Zod en mode strict à l'écriture et à la lecture. Ordre stable.

## 8. Données
SQLite (WAL, clés étrangères actives), un fichier dans `DONNEES_DIR` (défaut `./donnees`, ignoré par Git). Migrations SQL numérotées, appliquées au démarrage dans une transaction, avec sauvegarde avant.
- Sauvegarde après chaque changement (au plus une par minute, 50 gardées), par l'API de sauvegarde de SQLite.
- Copie chiffrée à la demande : AES-256-GCM, clé dérivée par scrypt d'une phrase que seul le propriétaire connaît, jamais enregistrée.
- Restauration : vérifie l'intégrité et la version, sauvegarde l'état actuel d'abord, puis remplace.
- Export complet en JSON ouvert et import du même format, sans perte. Import du format « activation v4 » (`docs/exemples/activation-v4.json`) avec aperçu avant écriture. **Un import n'allume jamais rien** : tout ce qui arrive est éteint. Une validation importée n'est gardée que si le propriétaire le coche.

## 9. Sécurité
Premier démarrage : création du compte propriétaire, protégée par un code affiché dans le terminal du serveur. Mots de passe scrypt (12 caractères au moins), sessions en base (jeton haché), cookie httpOnly + SameSite=Strict, limite d'essais, double facteur TOTP avec codes de secours. En-têtes stricts (CSP avec nonce, frame-ancestors 'none', noindex). Contrôle de l'origine sur toute écriture. Liens acceptés : `https:` et `http:` seulement. Écoute sur 127.0.0.1 par défaut.

## 10. Site public
Next.js, statique. Lit `EXPORT_PUBLIC` (chemin d'un fichier). Fichier absent ou vide : page neutre « Site en préparation », `noindex`. Fichier invalide : la construction s'arrête, le site en ligne ne change pas. Aucun texte de marque dans le code. Blocs par type, chacun invisible s'il est vide. Données structurées, sitemap et indexation seulement si `SITE_INDEXABLE=oui` et contenu non vide. Aucun traceur, aucun cookie. LCP ≤ 1,8 s au téléphone, CLS 0.
