# Lot 9, partie B : données, incidents, charge

Branche : `lot/recettes-b`. Scénarios 7 à 10 de docs/consignes/lot-9-recettes.md. Fichiers d'essai : `apps/console/e2e/recettes-b-*.spec.ts`. Bilan : docs/recettes/BILAN-B.md.

## Pour les deux parties

- Partez de `origin/lot/reunion-5-a-8` (pas de main) : elle réunit les lots 5 à 8 et l'audit 1. Avant de livrer, réunissez de nouveau `origin/lot/reunion-5-a-8` ou `origin/main` si la première a été fusionnée.
- Lisez aussi docs/DECISIONS.md, docs/audits/audit-1.md et docs/consignes/commun-5-a-8.md.
- L'autre partie travaille en même temps : gardez vos corrections petites, un commit chacune, et n'arrangez pas ce qui n'est pas de votre partie. Notez-le dans votre bilan.
- Essai rouge d'abord, puis correction. Ne supprimez ni n'affaiblissez un essai pour le rendre vert.
- Ce que vous n'avez pas pu jouer, écrivez-le clairement. Pas de « tout est bon » sans preuve.
- Données fictives seulement. Pas de PR, pas de fusion.

## Défaut connu, à corriger en premier

La commande `scripts/restaurer.ts` remet une vieille sauvegarde telle quelle : elle **rallume** des fiches éteintes depuis. L'écran de restauration l'empêche déjà (`adapter` dans `apps/console/src/app/(prive)/donnees/serveur/restauration.ts`).
Une seule règle pour les deux chemins : déplacez cette adaptation dans `apps/console/src/serveur/` et appelez-la des deux côtés. Elle garde aussi les compteurs de numéros, le dernier allumage, les comptes coupés, et annule les invitations.
Si la base actuelle est absente ou illisible, tout arrive éteint. Le contrôle de forme de l'écran (`controler`) sert aussi à la commande.
Dites à la fin de la commande combien de fiches ont été éteintes, et corrigez docs/exploitation/sauvegarder.md.

## En plus, pour cette partie

- « Remplacer » une fiche allumée par un import : elle doit finir éteinte, ou garder exactement les mêmes mots publics. Prouvez-le.
- Mesurez Aujourd'hui et Sorties à 5 000 fiches (lot 6 ne l'a pas fait). Au-delà de 500 ms, corrigez.
- La limite d'envoi de 61 Mo vaut aussi avant connexion : mesurez la mémoire de dix gros envois sans session, et réduisez si la console tombe.
