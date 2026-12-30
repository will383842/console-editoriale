# Lot 4 — Données (`packages/donnees`, `@console/donnees`)

## Fonctions (pures, sans base ni réseau)
- `ecrireExportComplet(donnees)` / `lireExportComplet(octets)`.
- `analyserImport(octets, existant, options)` : aperçu. `preparerImport` : fiches, types et usages à écrire.
- `exporterCsv(fiches, { vue })` : `vue` est obligatoire. Passez `(f) => vuePour(f, role, toutes)` du noyau.
- `await chiffrer(octets, phrase)` / `await dechiffrer(octets, phrase)`.
## Formats
- `export-complet` version 1 : JSON, schéma strict, ordre stable, aller-retour sans perte.
- Activation v4 : le format est reconnu seul ; `typeParDefaut` est obligatoire. « moment » va dans le résumé.
- CSV : point-virgule, BOM, formules neutralisées, listes séparées par « | », personnes en JSON.
- Copie : AES-256-GCM, scrypt (N=2^17, r=8, p=1), en-tête de 40 octets authentifié.

## Choix
- Tout arrive éteint. La première confirmation « plus tard » est effacée.
- Remplacer : numéro par numéro (`remplacer`). Aucune version n'est retirée ni réécrite.
- Une case CSV vide, ou un champ absent du format v4, n'efface rien.
- Une référence nouvelle vers une fiche absente écarte la fiche, et celles qui la citent.

## À faire par l'appelant
- Vérifier que le demandeur est propriétaire, écrire en une transaction avec l'historique, avancer les compteurs.
- Journal et réglages sont rendus tels quels par `preparerImport` : décidez quoi en faire.

## Limites
- 64 Mio par fichier (environ 20 000 fiches bien remplies), 256 Mio par contenu chiffré.
- L'export complet ne contient ni comptes, ni dates d'allumage (table `allumages`), ni compteurs de numéros.
- Un réglage ou un détail du journal dont le nom ressemble à un secret fait refuser tout l'export.
- Le CSV n'est pas une sauvegarde : ni historique des versions, ni archivage, ni partage.

- Doute : remplacer une fiche peut changer son niveau de plusieurs crans, alors que la console avance d'un cran.
