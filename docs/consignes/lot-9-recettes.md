Lisez AGENTS.md, docs/SPECIFICATION.md, docs/LOTS.md, docs/livraisons/*.md et packages/noyau/src, puis réalisez le LOT 9 « Recettes par l'écran » en entier. Branche : lot/recettes, créée depuis origin/main. Dossiers : apps/console/e2e, apps/site/e2e et docs/recettes (plus pnpm-lock.yaml, et des composants communs seulement si rien n'existe).

Jouez la console construite pour de vrai (pnpm build puis start), par l'écran seulement, comme une personne. Pour chaque défaut trouvé : un test qui échoue, puis la correction minimale, dans un commit à part.

Scénarios, chacun sur ordinateur et téléphone, avec contrôle axe :
1. Premier démarrage, compte propriétaire, connexion, erreurs, limite d'essais, double facteur, codes de secours, déconnexion, session expirée.
2. Une fiche du début à la fin : ajouter, valider, allumer, export, page du site public construite avec cet export, éteindre, reconstruire, contenu disparu partout (texte, sitemap, données structurées).
3. Les treize blocages, un par un, puis plusieurs à la fois ; le délai de 14 jours ; la double confirmation un autre jour (horloge pilotée par une variable refusée en production).
4. Modifier une fiche allumée : l'ancienne version validée reste dans l'export.
5. Dépendances en cascade, lancement groupé réussi et refusé.
6. Assistant et lecteur : chaque écran, chaque action appelée directement, chaque adresse devinée.
7. Import des trois formats, fichiers abîmés ou hostiles, export, copie chiffrée, mauvaise phrase, restauration.
8. Deux onglets qui modifient la même fiche ; double clic ; retour arrière du navigateur ; coupure pendant l'envoi.
9. 5 000 fiches : bibliothèque et recherche sous 500 ms côté serveur.
10. Clavier seul, zoom à 200 %, textes très longs, accents et emoji.

Livrez docs/recettes/BILAN.md : un tableau scénario, résultat, défaut, correction, et ce qui n'a PAS pu être testé.

Tests d'intégration sur une vraie base temporaire, puis essai réel dans un navigateur Playwright (ordinateur 1280 px et téléphone 375 px) avec les données fictives. Regardez vos captures et corrigez ce qui est laid, coupé ou confus. Textes simples, vouvoiement, aucun mot technique à l'écran.

Commitez et poussez à chaque étape sur lot/recettes. Ne fusionnez pas, n'ouvrez pas de PR. À la fin : pnpm verifier et pnpm build verts, puis docs/livraisons/recettes.md (30 lignes au plus).
