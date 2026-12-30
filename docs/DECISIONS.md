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

## Images (lot 12)

12. **L'image appartient à une version**, comme le texte. L'ajouter, la remplacer ou la retirer crée une version en attente. Valider fige le texte et l'image ensemble.
13. **Une image seule, sans texte, se valide.** La règle de validation ne change pas : elle n'a jamais exigé de texte. Aucune règle de verrou n'est touchée.
14. **Conséquence à connaître** : le fichier remis au site ne porte pas d'image. Une photo allumée sans texte n'y va donc pas : elle ferait une carte vide sur le site. Avec un texte, seul le texte sort.
15. **Une sortie peut être notée sans texte** quand la version a une image. Sans image, le texte reste obligatoire.
16. **Restaurer éteint aussi** une fiche dont l'image validée diffère de la copie.
17. **Place de la zone d'image.** À l'ajout : juste après le type. À la modification d'une fiche photo : en tête. Pour les autres types : après le titre et le texte.
18. **Sans JavaScript**, les pages Ajouter et Modifier envoient `Referrer-Policy: same-origin` au lieu de `no-referrer`. Sans cela le navigateur cache l'origine et la console refuse l'envoi. Rien n'est dit aux autres sites. Sans JavaScript, il faut aussi rechoisir le fichier après un refus.
19. **Limite d'un assistant** : 1,8 Mo pour l'image, pour laisser la place au texte dans les 2 Mo de l'envoi.
20. **Limite d'import** : 60 Mo (40 Mo d'images font 54 Mo en base64), sous l'envoi maximal de Next (61 Mo).
21. **Import** : une image déjà présente au bit près est reprise sans réencodage. Ainsi le même fichier importé deux fois ne change rien.
22. **Tableau CSV et fichier d'activation** ne parlent pas d'images : l'image en place est gardée. Dans un export complet, l'absence veut dire « pas d'image ».
23. **Le lecteur** voit, sur « Ce qui est public », l'image validée des contenus exportables, avec la mention qu'elle ne part pas dans l'export. Il n'a pas de bouton de téléchargement.
24. **Aucun optimiseur d'image** : `images.unoptimized` dans la configuration.
