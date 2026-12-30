# Recettes, partie A : le parcours de confiance

Branche `lot/recettes-a`, avec `origin/lot/reunion-5-a-8` (a8f784a) réunie. Console construite, Chromium, ordinateur 1280 px et téléphone 375 px, données fictives.

**Dernier passage** : `pnpm verifier` et `pnpm build` verts. `pnpm e2e` : site 99 réussis et 7 sautés, console 110 réussis et 2 sautés (les appels directs, joués sur ordinateur seulement).

## Résultats

| Scénario | Ce qui a été joué | Résultat | Défaut | Correction |
|---|---|---|---|---|
| 1 Connexion | Premier démarrage, faux code, limite de 5 essais, compte inconnu, double facteur, codes de secours à usage unique, déconnexion et retour arrière, expiration à 2 h et 12 h, envoi après expiration | Conforme | Aucun | |
| 2 Fil complet | Ajouter, valider, allumer, exporter, **construire le vrai site**, éteindre, exporter, reconstruire, puis tout éteindre. Recherche dans tous les fichiers construits et leurs noms | Conforme. Rien de « plus tard », de « jamais », d'éteint ni de réserve dans le site. L'élément éteint disparaît des pages, du plan du site et des données structurées | Aucun | |
| 3 Blocages | Chacun des 14 codes du noyau (le rôle est au scénario 6), puis sept à la fois. Raison écrite, pas de bouton, appel direct refusé sans rien écrire. 13e et 14e jour, double confirmation, 8 jours | Conforme | Aucun | |
| 4 Fiche allumée | Texte en attente, confirmation, annulation, reprise d'une version, assistant | Conforme : la version validée reste dans l'export | Cadre « La fiche » vide si aucune rubrique | Cadre masqué |
| 5 Groupes | Chaîne de trois, dépendance en boucle, refus pour une fiche, fiche changée entre-temps, règle des 14 jours | Conforme | Aucun | |
| 6 Rôles | Chaque adresse pour assistant, lecteur et visiteur. Les 42 actions : `connexion` et `premierDemarrage` au scénario 1 ; les autres refusées sans le droit ou depuis un autre site, et acceptées avec. Une nouvelle action sans essai fait échouer le test | Deux défauts | L'assistant lisait les **supports des fiches cachées** sur « Usages » et « Sorties » | `supportsConnus` filtre par rôle |
| | | | « Page introuvable » : deux zones principales l'une dans l'autre (accessibilité) | `(prive)/not-found.tsx` |

## L'horloge : écart avec la consigne

Il n'existait aucune variable d'horloge dans l'application, et la console construite tourne toujours en production. Plutôt que d'ajouter une porte dans le code, l'horloge est chargée par les essais seuls (`e2e/recettes-a-horloge.mjs`, `node --import`). L'application ne lit pas `HORLOGE_ESSAI` ; un essai le vérifie.

## À décider (non corrigé)

1. **Éteindre ne change pas le site tout seul** : il faut « Exporter le public », puis reconstruire le site. C'est voulu (rien ne se publie seul), mais l'écran ne le dit pas après « Éteindre ». Même chose pour des droits expirés.
2. « Confirmer une première fois » est proposé même quand d'autres raisons bloquent la fiche.
3. `app/error.tsx` ouvre aussi une seconde zone principale dans l'espace connecté (lu dans le code, erreur non provoquée).

## Pas testé

- La limite de 50 essais tous comptes réunis, par l'écran.
- Un vrai mandataire HTTPS (cookie sécurisé, `ORIGINE_CONSOLE`), un vrai hébergement du site, sa photo.
- Node 24 (ici Node 22) et la CI (pas de PR). Autres navigateurs, vrai téléphone.
- Le changement d'heure pendant les délais (couvert par les essais du noyau seulement).
- Scénarios 7 à 10 : partie B. Ses dossiers n'ont pas été touchés.

## Pour la réunion des deux parties

Fichiers de l'application changés ici : `usages/lecture.ts`, `fiches/[numero]/page.tsx`, `(prive)/not-found.tsx` (nouveau). Aucun changement de `types.ts`, aucune migration.
