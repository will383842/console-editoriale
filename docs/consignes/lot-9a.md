# Lot 9, partie A : le parcours de confiance

Branche : `lot/recettes-a`. Scénarios 1 à 6 de docs/consignes/lot-9-recettes.md. Fichiers d'essai : `apps/console/e2e/recettes-a-*.spec.ts`. Bilan : docs/recettes/BILAN-A.md.

## Pour les deux parties

- Partez de `origin/lot/reunion-5-a-8` (pas de main) : elle réunit les lots 5 à 8 et l'audit 1. Avant de livrer, réunissez de nouveau `origin/lot/reunion-5-a-8` ou `origin/main` si la première a été fusionnée.
- Lisez aussi docs/DECISIONS.md, docs/audits/audit-1.md et docs/consignes/commun-5-a-8.md.
- L'autre partie travaille en même temps : gardez vos corrections petites, un commit chacune, et n'arrangez pas ce qui n'est pas de votre partie. Notez-le dans votre bilan.
- Essai rouge d'abord, puis correction. Ne supprimez ni n'affaiblissez un essai pour le rendre vert.
- Ce que vous n'avez pas pu jouer, écrivez-le clairement. Pas de « tout est bon » sans preuve.
- Données fictives seulement. Pas de PR, pas de fusion.

## En plus, pour cette partie

- Scénario 2 : le fil complet est le plus important. Construisez vraiment le site public avec l'export de la console, avant et après « éteindre ».
- Vérifiez qu'un élément « plus tard » ou « jamais » n'apparaît nulle part dans le site construit : cherchez son numéro, son titre et son texte dans tous les fichiers de sortie.
