Lisez AGENTS.md, docs/SPECIFICATION.md (surtout la partie 8), docs/LOTS.md, docs/exemples/activation-v4.json et packages/noyau/src/types.ts, puis réalisez le LOT 4 « Données » en entier. Branche : lot/donnees, créée depuis origin/main. Dossier : packages/donnees seulement (plus pnpm-lock.yaml). Nom du paquet : @console/donnees. Fonctions pures sur objets et octets : ni SQLite, ni réseau, ni horloge cachée.

À livrer :
1. Le format ouvert de l'export complet (format 'export-complet', version 1 : fiches, versions, usages, journal, types, réglages non secrets ; jamais de mot de passe, session, secret TOTP ni code de secours), avec schéma Zod strict, écriture en ordre stable et lecture. Aller-retour sans perte prouvé par tests.
2. Import : analyserImport(octets, existant, options) rend un aperçu (nouvelles fiches, déjà présentes, différences champ par champ, erreurs avec leur endroit) sans rien écrire ; préparerImport rend les fiches à écrire. Un import n'allume JAMAIS rien : allumee passe à false, et l'aperçu le dit. Une validation importée n'est gardée que si l'option garderValidations est vraie. Un numéro déjà présent n'est jamais écrasé sans choix explicite, fiche par fiche.
3. Import du format activation v4 : reprend id, niveau, titre (titre de travail, jamais titre public), texte_public (version 1), depend_de, reponses_requises, supports, signal, moment ; les champs inconnus sont signalés, pas perdus en silence.
4. Import et export CSV de la bibliothèque (séparateur point-virgule, UTF-8 avec BOM, protection contre les formules de tableur, sans réserve pour qui n'y a pas droit).
5. Copie chiffrée : AES-256-GCM, clé dérivée par scrypt (paramètres forts écrits dans l'en-tête), sel et nonce aléatoires, en-tête authentifié, version de format ; message clair et unique en cas de mauvaise phrase ou de fichier abîmé ; limites sur les paramètres lus pour éviter un blocage mémoire.
6. Limites de taille et de nombre, protection contre __proto__ et contre les références à des fiches absentes.

Tests d'abord, avec tests par propriétés (fast-check) pour l'aller-retour et fichiers hostiles. Scripts types, lint, test.

Commitez et poussez à chaque étape sur lot/donnees. Ne fusionnez pas, n'ouvrez pas de PR. À la fin : pnpm verifier vert, puis docs/livraisons/donnees.md (30 lignes au plus) : fonctions, formats, choix, limites.
