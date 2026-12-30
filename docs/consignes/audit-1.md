# Audit 1 : règles, socle et données

Vous relisez, vous ne codez rien de neuf. Lisez AGENTS.md, docs/SPECIFICATION.md, docs/DECISIONS.md, docs/livraisons/*.md, puis TOUT le code de packages/noyau, packages/donnees et apps/console/src/serveur, la migration SQL, proxy.ts, les actions et les pages déjà présentes. Branche : audit/1, créée depuis origin/main.

Cherchez, avec une preuve pour chaque point (un essai qui échoue ou une suite d'appels exacte) :
1. Une fiche non validée, éteinte, archivée, « plus tard », « jamais », aux droits expirés, ou dont une dépendance n'est plus publique, qui pourrait entrer dans l'export public.
2. Un assistant ou un lecteur qui lit, devine ou modifie ce qu'il ne doit pas (liste, compteurs, recherche, étiquettes, journal, messages d'erreur, ordre des erreurs).
3. Sessions, jetons, mots de passe, double facteur, codes de secours, premier démarrage, limite d'essais : contournement, rejeu, course entre deux requêtes, fuite par le temps de réponse.
4. Origine des requêtes, adresse de retour, en-têtes, mandataire, cookie.
5. Base : transactions, conflit de révision, migrations, sauvegarde pendant une écriture, restauration, arrêt brutal, horloge et heure d'été (Paris).
6. Import, export, chiffrement : perte de données, effacement silencieux, fichier hostile.
7. Écarts entre le code et la spécification, essais qui ne prouvent rien.

Pour chaque défaut CERTAIN : un essai qui échoue, puis la correction minimale, un commit par défaut. Pour un doute ou un choix : écrivez-le, ne corrigez pas. Ne changez pas les écrans des lots 5 à 8, en cours ailleurs. Pas de migration.

Livrez docs/audits/audit-1.md : un tableau (gravité, fichier:ligne, scénario, corrigé ou non), puis ce qui a été vérifié et jugé bon, puis ce qui n'a PAS été vérifié. 80 lignes au plus. pnpm verifier vert, poussez sur audit/1. Pas de PR, pas de fusion.
