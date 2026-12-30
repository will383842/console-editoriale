# Lot 5 — Bibliothèque et fiche

**Fait** : `/bibliotheque` (recherche, filtres dans l'adresse, tri, pages), ajout, modification, fiche complète et lancement groupé (`/bibliotheque/lancer`). Aucune migration, aucun composant commun changé, `types.ts` inchangé.

**Vérifié** (Node 24) : `pnpm verifier`, `pnpm build` et `pnpm e2e` verts.
- `tests/fiches-actions.test.ts` : chaque action appelée directement, avec chaque rôle refusé.
- `e2e/fiches-parcours.spec.ts` : parcours à 1280 et 375 px, avec captures.

**Vitesse à 5 000 fiches** (lecture en base, hors affichage) : liste filtrée ou paginée de 2 à 25 ms. Préparation des règles d'une fiche : environ 60 ms.

**Choix**
- Conflit : seules les rubriques que vous avez changées sont reportées. Celles changées par un autre sont gardées. Si les deux ont changé la même, l'écran le dit avant.
- Fiche allumée : la confirmation est demandée dès que l'export ou l'aperçu de la fiche changerait.
- L'aperçu avant d'allumer est construit par la liste blanche du noyau.
- Éteindre passe même si la fiche a changé depuis l'affichage.

**Limites**
- La liste ne dit pas « allumée, mais retenue » : seul l'écran de la fiche le dit.
- Lancement groupé : 100 fiches au plus. Les cases cochées sont perdues si vous changez de page avant d'ouvrir le lancement. Les fiches déjà dans le lancement sont gardées.
- Une fiche archivée ne se désarchive pas.
- Juste après une action, le titre de l'onglet est vide un court instant. L'essai attend qu'il revienne.

**À dire au lot 2** : la boîte de `Confirmation` s'ouvre en bas si son contenu est long. Ici le contenu défile à part.
