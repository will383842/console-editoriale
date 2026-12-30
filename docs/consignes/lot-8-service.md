Lisez AGENTS.md, docs/SPECIFICATION.md, docs/LOTS.md, docs/livraisons/*.md et packages/noyau/src, puis réalisez le LOT 8 « Mise en service » en entier. Branche : lot/service, créée depuis origin/main. Dossiers : Dockerfile, docker/, scripts/ et docs/exploitation (plus pnpm-lock.yaml, et des composants communs seulement si rien n'existe).

À livrer :
1. Sur un ordinateur Windows, sans Docker : scripts/demarrer.ps1 et scripts/arreter.ps1 (vérifie Node, installe, construit si besoin, démarre sur 127.0.0.1, ouvre la page, n'arrête que le processus qu'il a lancé). Écrit en PowerShell 5 compatible.
2. Deux images Docker séparées, console et site : plusieurs étapes, utilisateur sans privilège, système de fichiers en lecture seule sauf le dossier de données, contrôle de santé qui ne révèle rien, arrêt propre. Un docker-compose d'exemple ; console liée à 127.0.0.1 par défaut.
3. Tâche GitHub qui construit les images et les contrôle par une recherche de failles connues, sans rien publier ni déployer ; versions des actions figées par empreinte.
4. docs/exploitation : installer, démarrer, mettre à jour, sauvegarder, essai de restauration, mettre en ligne derrière HTTPS avec double facteur obligatoire, revenir en arrière, que faire en cas de perte du mot de passe (commande locale sur le serveur). Phrases simples, une page par sujet.
5. Un essai automatique : démarrer l'image, créer le compte, ajouter une fiche, sauvegarder, détruire le conteneur, restaurer, retrouver la fiche.

Tests d'intégration sur une vraie base temporaire, puis essai réel dans un navigateur Playwright (ordinateur 1280 px et téléphone 375 px) avec les données fictives. Regardez vos captures et corrigez ce qui est laid, coupé ou confus. Textes simples, vouvoiement, aucun mot technique à l'écran.

Commitez et poussez à chaque étape sur lot/service. Ne fusionnez pas, n'ouvrez pas de PR. À la fin : pnpm verifier et pnpm build verts, puis docs/livraisons/service.md (30 lignes au plus).
