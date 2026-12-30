# Lot 11 : refonte visuelle de la console

Branche `lot/visuel`, partie de `lot/reunion-9`. Tu conçois ET tu codes, d'une seule main, pour que tout se ressemble.

## Le constat
La console est solide mais grise, faite de longues listes et de formulaires. Le propriétaire est un dirigeant, pas un informaticien, souvent sur téléphone. Il demande un outil **parfait, moderne (2027), intuitif, facile à comprendre du premier coup d'œil, très visuel, peu de texte**.

## Ce qui change dans la spécification
« Neutres seulement » est remplacé par une vraie identité visuelle. Mets à jour `docs/SPECIFICATION.md` (écrans) et `docs/DECISIONS.md`. Tout le reste de la spécification tient.

## Ce qui ne change JAMAIS
- Les règles : deux verrous, rôles, niveaux, confirmations, délais, export, restauration. Ne touche ni à `packages/`, ni aux migrations, ni à la logique de `src/serveur` (une lecture en plus pour un compteur est permise, avec le même filtre de visibilité par rôle).
- Aucun essai affaibli ou supprimé. Si un mot d'écran change, l'essai suit et vérifie la même chose.
- Politique de sécurité du contenu, aucune ressource extérieure, aucun traceur. Polices et dessins dans le dépôt.
- Un statut est toujours ÉCRIT en plus de sa couleur et de son icône. Contrastes AA, clavier, zoom 200 %, mouvement réduit, cibles de 44 px, zéro défaut axe.
- Les actions utilisables sans JavaScript aujourd'hui le restent.
- Dépôt public : uniquement des données inventées, aucun nom réel.

## Direction
Un outil éditorial haut de gamme : chaleureux, net, de l'air, une hiérarchie forte. Pas un tableau de bord générique : évite dégradés violets, verre dépoli, ombres partout, émojis, cartes dans des cartes.
- Jetons CSS : fonds, surfaces, encre, UN accent affirmé, une couleur par statut, échelles d'espace, de rayon et de texte. Thème clair, et thème sombre qui suit le système, soignés tous les deux.
- Une famille d'icônes SVG dessinées dans le dépôt (trait identique) : menu, chaque type de fiche, chaque statut, actions. Pas de grosse dépendance.
- Chaque type de fiche a son icône et sa teinte douce : on reconnaît une photo, une histoire ou un chiffre sans lire.
- Mouvements courts et utiles seulement.

## Écrans
1. **Aujourd'hui** : UNE prochaine action en grand, avec son bouton. Puis les compteurs visuels et cliquables. Puis une frise claire « en réserve → à valider → prête → allumée » avec les nombres. Les listes sont courtes (3 au plus, puis « Tout voir »), jamais deux fois la même fiche sans raison.
2. **Fiches** : grille de cartes (icône du type, titre, statut) et vue liste au choix, gardé dans l'adresse. Filtres rapides par statut et par type en pastilles avec leur nombre ; les filtres rares restent repliés. Le numéro devient discret. Le niveau s'affiche avec des mots clairs et une icône.
3. **Une fiche** : le texte public est la vedette, présenté comme un lecteur le verra. À côté, le chemin en étapes (écrite, validée, allumée), avec l'étape en cours et UN bouton principal. « Éteindre » reste immédiat et bien visible quand elle est allumée. Les détails vides ne s'affichent pas. Le reste est replié.
4. **Ajouter ou modifier** : on choisit d'abord le type par de grandes tuiles, puis seulement titre et texte ; tout le reste sous « Ajouter des précisions ». L'avertissement sur l'intime reste visible. Rien de saisi n'est perdu après un refus.
5. **Usages, Sorties, Données, Réglages** : même langage ; choix en cartes à icône ; actions risquées à part.
6. **Connexion, premier démarrage, invitation, erreurs, écrans vides** : soignés, accueillants, un dessin sobre, une phrase, un bouton. Le code de vérification reste possible mais replié ou discret.
7. **Menu** : icônes et mots ; « Se déconnecter » en bas, discret ; sur une page longue, le menu reste en haut à l'écran (aujourd'hui il glisse au milieu de la page) ; au téléphone, barre du bas à icônes, avec 5 entrées au plus et un « Plus » si besoin.

## Mots
Phrases de moins de 12 mots quand c'est possible. Une seule aide par champ, et seulement si elle évite une erreur. Vouvoiement. Pas de jargon (« double facteur », « export », « niveau ») sans mot simple à la place ou à côté.

## Méthode
1. Lis `AGENTS.md` s'il existe, `docs/SPECIFICATION.md`, `docs/DECISIONS.md`, `docs/audits/finale.md`. Regarde les captures actuelles après `pnpm e2e`.
2. Fais d'abord Aujourd'hui, Fiches et Une fiche. REGARDE tes captures (ordinateur 1280, téléphone 390, clair et sombre), critique-les sévèrement, corrige. Au moins trois passages.
3. Étends à tous les autres écrans, avec les cas durs : titres très longs, 500 fiches, zéro fiche, refus, panne.
4. Parcours joués à l'écran comme un débutant : ajouter, valider, allumer, retrouver, éteindre. Compte les clics avant et après ; aucun ne doit augmenter.
5. `pnpm verifier`, `pnpm build`, `pnpm e2e` complets et verts. Dis exactement ce qui ne l'est pas.
6. Pousse un commit par étape sur `lot/visuel`. N'ouvre pas de PR. Ne touche à aucune autre branche, sauf : `captures/visuel` (sans parent), avec les 16 captures les plus parlantes, noms clairs, dont clair, sombre et téléphone.
7. Écris `docs/livraisons/lot-11.md` : ce qui change, clics avant/après, ce qui reste faible à ton avis. Une page.
