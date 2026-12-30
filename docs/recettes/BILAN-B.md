# Recettes, partie B : données, incidents, charge

Branche `lot/recettes-b`. Console construite, données fictives, navigateur Chromium à 1280 et 375 px.
Chaque défaut a eu un essai rouge avant sa correction.

## Résultats

| Scénario | Résultat | Défaut trouvé | Correction |
|---|---|---|---|
| Défaut connu : la commande de restauration | Corrigé | Elle rallumait des fiches éteintes depuis | Une seule règle (`serveur/restauration.ts`) pour l'écran et la commande. Base absente ou illisible : tout éteint. La commande dit combien |
| 7. Import, fichiers hostiles, copie, restauration | Corrigé | Un fichier mal formé affichait des phrases en anglais technique | Phrases en français |
| « Remplacer » une fiche allumée | Bon | Aucun | Prouvé : éteinte, ou inchangée si « Remplacer » n'est pas coché |
| 8. Deux onglets, double clic, retour arrière | Bon | Aucun | |
| 8. Coupure pendant l'envoi | Corrigé | La saisie d'une fiche était perdue. La page disait « Rien n'a été publié », même quand le geste était fait | La saisie reste. Le message dit de vérifier |
| 9. Aujourd'hui à 5 000 fiches | Corrigé | 566 ms (propriétaire), 2 067 ms (assistant) | 130 et 140 ms |
| 9. Sorties, Fiches, Usages à 5 000 fiches | Bon | Aucun | Sorties 60 à 80 ms, Fiches 15 à 25 ms, Usages 135 ms |
| Gros envois sans session | Corrigé | Dix envois de 60 Mo : 837 Mo de mémoire. Console tuée à 512 Mo | Refus avant lecture. Cent envois à 512 Mo : 122 Mo |
| 10. Clavier seul | Bon | Aucun | |
| 10. Zoom à 200 % | Corrigé | Au téléphone, « Se déconnecter », « Données » et « Réglages » sortaient de l'écran | En-tête et menu passent à la ligne |
| 10. Textes très longs, emoji | Corrigé | Un nom de support d'un seul bloc élargissait la page de 3 000 px | Il passe à la ligne |
| 10. Accents | Corrigé | « oeuvre » ne trouvait pas « œuvre » | La recherche essaie les deux écritures |

Essais : `apps/console/e2e/recettes-b-*.spec.ts`, et `recettes-b*.test.ts` dans la console, le noyau, les données et les commandes.

## Limites d'envoi, désormais

Sans session : 100 Ko. Assistant et lecteur : 2 Mo. Propriétaire : 61 Mo, comme avant.

## Fichiers communs touchés (à savoir avant de réunir avec la partie A)

Noyau (`vuesPour`), `instrumentation.ts`, `app/error.tsx`, `composants/*.module.css`, `serveur/fiches.ts` (recherche).
`types.ts` ne change pas. Aucune migration.

Réunion d’essai avec `lot/recettes-a` (17cf190), non poussée : aucun conflit, vérifications et essais par l’écran verts (198, 2 ignorés, plus le site).

## Restent à décider

- Restauration : une fiche qui sort déjà reste allumée avec les droits et dépendances **de la copie**. Une date de fin de droits ajoutée depuis serait perdue. Faut-il l'éteindre aussi ?
- Coupure pendant un autre envoi (usage, réglage, bouton d'une fiche) : la page d'erreur s'affiche et la saisie de ce petit formulaire est perdue.
- Session finie pendant l'envoi d'un gros fichier : on lit « La réponse n'est pas arrivée » au lieu de revenir à la connexion.
- Restauration à l'écran : un geste fait dans la même fraction de seconde que le remplacement serait perdu (lu dans le code, non reproduit).
- Au téléphone, texte doublé, le menu prend deux lignes, soit environ un quart de l'écran.

## Pas testé

- Image Docker, Windows et ses scripts, mandataire HTTPS (Caddy) devant le refus des gros envois.
- Firefox, Safari, un vrai téléphone, un lecteur d'écran, le zoom du navigateur lui-même (simulé par la largeur ou la taille du texte).
- Vraie coupure réseau (simulée par le navigateur), coupure de courant, disque plein.
- Temps mesurés sur une machine d'essai à 4 cœurs, avec une seule personne à la fois.
