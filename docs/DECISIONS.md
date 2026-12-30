# Décisions prises après la livraison des lots 1 et 2

Elles complètent `SPECIFICATION.md` et valent pour les lots 5 à 9.

1. **Valider une nouvelle version d'une fiche allumée la rend publique tout de suite.** C'est voulu, mais l'écran le dit avant le geste et demande une confirmation : « Cette fiche est allumée. Ces nouveaux mots remplaceront tout de suite les anciens dans l'export. »
2. **Avant d'allumer, l'écran montre l'aperçu exact de ce qui sort** : titre public, texte validé, date, lien, auteur, publics, supports. Ces rubriques ne sont pas versionnées ; l'aperçu est donc le contrôle final. Si une de ces rubriques a changé depuis l'affichage, le geste est refusé (révision).
3. **Modifier une rubrique publique d'une fiche allumée** demande la même confirmation que le point 1.
4. **Une fiche allumée s'éteint avant de passer à « plus tard » ou « jamais ».** Le noyau le refuse.
5. **Une fiche allumée peut sortir seule de l'export** (droits expirés, dépendance éteinte), puis y revenir. L'écran dit « allumée, mais retenue » avec la raison. Aujourd'hui la signale.
6. **Réponses requises** : des numéros de fiches qui doivent avoir une version validée.
7. **Rôles** : `modifierTexte` et `revenirA` ne contrôlent pas le rôle ; passez toujours par `executerAction` et `enregistrerFiche`.

## Refonte visuelle (lot 11)

8. **« Neutres seulement » est remplacé par une identité visuelle** : accent outremer pour agir, jaune lampe pour ce qui est allumé. Le jaune ne sert à rien d'autre, sauf au signe de la console et à ses dessins.
9. **Le niveau a deux écritures.** Partout, des mots clairs : « Peut sortir », « À décider », « Pour plus tard », « Ne sort jamais ». Dans les réglages d'une fiche, le nom exact du niveau reste, car les messages du noyau l'emploient.
10. **Le type et le statut se filtrent par pastilles.** Chaque nombre suit la recherche en cours et le rôle : il ne compte jamais une fiche cachée.
11. **Le code de vérification est replié** à la connexion. Un compte protégé par un code fait donc un geste de plus. Le message de refus ne dit pas s'il manque, pour ne rien apprendre à un intrus.
