Lisez AGENTS.md, docs/SPECIFICATION.md, docs/LOTS.md, docs/livraisons/*.md et packages/noyau/src, puis réalisez le LOT 7 « Données et réglages » en entier. Branche : lot/reglages, créée depuis origin/main. Dossiers : apps/console/src/app/(prive)/donnees et reglages (plus pnpm-lock.yaml, et des composants communs seulement si rien n'existe).

À livrer :
1. Données : exporter tout (JSON), exporter le public (écrit aussi, de façon atomique, le fichier EXPORT_PUBLIC si la variable existe), CSV ; importer avec aperçu puis confirmation (export complet, activation v4, CSV), sans jamais rien allumer ; liste des sauvegardes ; copie chiffrée par phrase secrète saisie deux fois, avec l'avertissement « phrase perdue = copie perdue » ; restaurer : contrôle d'intégrité et de version, aperçu, sauvegarde de l'état actuel, mot à taper pour confirmer, toutes les sessions fermées ensuite. Utilisez @console/donnees.
2. Réglages : comptes (créer un assistant ou un lecteur par lien d'invitation à usage unique affiché une seule fois, désactiver, changer de rôle, jamais retirer le dernier propriétaire), changer son mot de passe (ferme les autres sessions), double facteur avec code QR dessiné localement et codes de secours, sessions ouvertes, types de contenu, étiquettes (renommer, fusionner).
3. Tout est réservé au propriétaire, sauf son propre mot de passe et son double facteur. Fichiers reçus : taille limitée, contenu contrôlé, nom ignoré.

Tests d'intégration sur une vraie base temporaire, puis essai réel dans un navigateur Playwright (ordinateur 1280 px et téléphone 375 px) avec les données fictives. Regardez vos captures et corrigez ce qui est laid, coupé ou confus. Textes simples, vouvoiement, aucun mot technique à l'écran.

Commitez et poussez à chaque étape sur lot/reglages. Ne fusionnez pas, n'ouvrez pas de PR. À la fin : pnpm verifier et pnpm build verts, puis docs/livraisons/reglages.md (30 lignes au plus).
