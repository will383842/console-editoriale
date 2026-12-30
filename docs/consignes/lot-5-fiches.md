Lisez AGENTS.md, docs/SPECIFICATION.md, docs/LOTS.md, docs/livraisons/*.md et packages/noyau/src, puis réalisez le LOT 5 « Bibliothèque et fiche » en entier. Branche : lot/fiches, créée depuis origin/main. Dossiers : apps/console/src/app/(prive)/bibliotheque et fiches (plus pnpm-lock.yaml, et des composants communs seulement si rien n'existe).

À livrer :
1. Bibliothèque : recherche sans accents, filtres dans l'adresse (type, statut, public, niveau, étiquette), tri, pagination côté serveur, rapide à 5 000 fiches (mesurez), bouton Ajouter, état vide utile.
2. Ajouter et modifier une fiche : toutes les rubriques, regroupées, repliées quand elles sont rares ; rappel « rien d'intime ici » ; droits obligatoires pour un contenu de tiers ; conflit d'édition signalé sans perte du texte saisi.
3. La fiche : en haut, l'état et TOUT ce qui bloque, en phrases claires (blocagesAllumage) ; texte public validé et texte en attente côte à côte ; Valider les mots (sur la version affichée) ; Allumer, avec l'avertissement « ce qu'éteindre ne retire pas » ; double confirmation pour « plus tard » ; aucun bouton Allumer pour « jamais » ; Éteindre immédiat, avec les endroits à nettoyer et les fiches qui en dépendent ; changer de niveau d'un cran ; programmer un rappel ; versions et retour en arrière ; archiver ; historique ; partager avec l'assistant.
4. Lancement groupé : choisir des fiches, voir les raisons fiche par fiche, tout ou rien.
5. Rôles : l'assistant et le lecteur ne voient ni n'atteignent ce qu'ils ne doivent pas, même en appelant l'action directement (test pour chaque action).

Tests d'intégration sur une vraie base temporaire, puis essai réel dans un navigateur Playwright (ordinateur 1280 px et téléphone 375 px) avec les données fictives. Regardez vos captures et corrigez ce qui est laid, coupé ou confus. Textes simples, vouvoiement, aucun mot technique à l'écran.

Commitez et poussez à chaque étape sur lot/fiches. Ne fusionnez pas, n'ouvrez pas de PR. À la fin : pnpm verifier et pnpm build verts, puis docs/livraisons/fiches.md (30 lignes au plus).
