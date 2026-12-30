# Lot 11 : refonte visuelle

Branche `lot/visuel`, depuis `lot/reunion-9`. Données inventées. `packages/` et les migrations n'ont pas bougé.

## Ce qui change

- **Identité** : jetons (couleurs, espaces, rayons, textes), clair et sombre. Une police de titres. Près de 70 icônes et 5 dessins SVG faits ici.
- **Aujourd'hui** : une action en grand, quatre compteurs, le chemin des fiches, des listes de 3 lignes, « Tout voir ».
- **Fiches** : cartes ou liste, pastilles avec nombres, icône et teinte par type. Une fiche allumée est cerclée de jaune.
- **Une fiche** : le texte en vedette, le chemin en trois étapes, un bouton principal. Au téléphone, les boutons restent sous le pouce.
- **Ajouter** : douze tuiles, un titre, un texte. Le reste est sous « Ajouter des précisions ».
- **Les autres écrans** suivent le même langage. Les sauvegardes à restaurer sont à part.
- **Serveur** : une lecture en plus, `compterFiches`, avec le filtre de visibilité par rôle. Les conditions de `listerFiches` sont sorties dans une fonction commune, sans changement.

## Clics, avant et après

Comptés dans le code et sur les écrans, saisie au clavier non comprise, en partant d'Aujourd'hui.

| Parcours | Avant | Après |
|---|---|---|
| Ajouter une fiche (type, titre, texte) | 5 | 4 |
| Valider les mots | 1 | 1 |
| Allumer, avec le « oui » | 2 | 2 |
| Retrouver une fiche par son statut | 6 | 2 |
| Éteindre | 1 | 1 |

**Trois gestes demandent un clic de plus** : saisir le code de vérification (replié), remplir une précision à l'ajout (titre public, auteur, lien…), ouvrir Données ou Réglages au téléphone (sous « Plus »). Les trois viennent de la consigne.

## Essais

Les essais suivent les nouveaux écrans : tuiles au lieu de la liste des types, précisions à ouvrir, « Plus » au téléphone, code à déplier. Ils vérifient la même chose qu'avant ; aucun n'est retiré. Ajoutés : thème sombre sur 19 écrans avec contrôle axe, menu visible en bas de 500 fiches, justesse des pastilles, aucune fiche en double sur Aujourd'hui, compteurs par rôle.

Un essai est devenu plus strict : le refus fait à l'assistant (`recettes-a-4`). Il passait avant l'arrivée du refus, car l'avertissement du haut dit la même phrase. Il attend maintenant le refus lui-même.

**Dernier passage** : `pnpm verifier` et `pnpm build` verts. Console : 226 réussis, 2 sautés (ils l'étaient déjà). Site : 99 réussis, 7 sautés (déjà aussi). Joué avec Node 22, alors que le dépôt demande Node 24. Les essais de la console ont tourné sur 4 processus au lieu de 2 ; celui du temps de réponse, seul : 181 ms au plus lent avec 5 000 fiches.

## Ce qui reste faible, à mon avis

1. Au téléphone, la recherche et les pastilles prennent encore presque un demi-écran avant la première carte.
2. « Peut sortir » et « À décider » suivent les mêmes règles dans le noyau : la nuance reste difficile à expliquer.
3. Les messages de blocage viennent du noyau. Ils sont justes, mais plus secs que le reste.
4. « Usages » et « Sorties » restent deux mots proches. Le menu gagnerait à dire « Où c'est sorti » et « Publier ».
5. Les types ajoutés depuis la console ont tous la même icône neutre.
6. Les champs de date suivent la langue du navigateur.
7. Pas vus sur un vrai téléphone, ni sous Safari ou Firefox, ni avec un lecteur d'écran. Aucun débutant réel n'a essayé.
8. Déjà là avant ce lot : des essais cherchent avec `?recherche=`, alors que l'écran lit `?q=`. Ils passent sans rien filtrer.
