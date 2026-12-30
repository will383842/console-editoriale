# Relecture finale

Branche `lot/finale`, depuis `lot/reunion-9` (bdf8e29). Données fictives. Node 22, Chromium à 1280 et 375 px.

**Dernier passage, sur le code final** : `pnpm verifier`, `pnpm build` et `pnpm e2e` verts. Site : 99 réussis, 7 sautés. Console : 218 réussis, 2 sautés. Les essais sautés l'étaient déjà avant.
**Question centrale** : aucun chemin trouvé par lequel une fiche interdite entre dans l'export public. La restauration pouvait garder allumée une fiche dont les droits ou les liens avaient changé : corrigé.

## Défauts corrigés

Preuve : R = essai rouge avant la correction, vert après.

| Gravité | Défaut | Preuve | Correction |
|---|---|---|---|
| Haute | Restaurer gardait allumée une fiche dont les droits, dépendances, réponses, accords ou niveau différaient de la copie | R | Règle stricte, déplacée dans le noyau (`restauration.ts`). L'écran et la commande disent combien |
| Haute | Un geste fait pendant le remplacement des données était perdu sans un mot (8 fiches perdues dans l'essai) | R | Geste refusé avec un message, connexion et invitation comprises |
| Moyenne | Un import désarchivait une fiche en silence, ce qui pouvait faire ressortir une fiche allumée qui en dépendait | R | L'archivage est gardé, l'aperçu le dit |
| Moyenne | Session finie pendant un gros envoi : « La réponse n'est pas arrivée ». Petit envoi de fichier : retour à la connexion sans explication | R | « Reconnectez-vous », partout |
| Moyenne | Après « Éteindre » ou des droits expirés, rien ne disait que le site en ligne ne change pas | R | Rappel sur la fiche, « Aujourd'hui », la restauration |
| Moyenne | Cookie de session sans `__Host-` en HTTPS | R | Préfixe en HTTPS, nom simple en HTTP. Les sessions HTTPS ouvertes devront se reconnecter une fois |
| Moyenne | Un numéro importé énorme décalait toute la suite | R | Refusé au-delà de 999999 pour nos préfixes |
| Faible | Archivage sans retour par l'écran | R | « Désarchiver » : éteinte. L'écran prévient si une autre fiche allumée ressortirait |
| Faible | « Confirmer une première fois » proposé alors qu'autre chose bloque | R | Proposé seulement s'il ne reste que cela |
| Faible | « Presse, presse » refusé ; « Été » et « été » faisaient deux étiquettes | R | Une seule, à la saisie, à l'import et au renommage. Pareil pour les supports |
| Faible | Date de retrait avant la date de sortie | R | Refusée, à l'import aussi |
| Faible | Type nouveau mal formé : aperçu bon, puis échec à l'écriture | R | Dit dès l'aperçu |
| Faible | Coupure sur un petit formulaire (usages, sorties, types, étiquettes, invitation) : saisie perdue | R (usages) | La saisie reste |
| Faible | `error.tsx` ouvrait une seconde zone principale | R | `(prive)/error.tsx` |
| Faible | Actions GitHub non figées dans `verifier.yml` | Lu | Empreintes complètes, celles de `images.yml`. Versions majeures changées (v4 vers v6 ou v7) |

**Import de 74 fiches éteintes par l'écran** (deux types nouveaux, une seule validée) : 0 allumée, 1 validée, export public vide. Bon dès le départ, aucun défaut.

## Points laissés, à décider

1. **Restaurer rend aussi à l'assistant ce qui lui a été retiré depuis.** Vérifié : une fiche partagée dans la copie, puis passée à « jamais » et non partagée, redevient visible pour lui. Rien ne sort en public. Conseil : relire les partages après une restauration.
2. Restaurer rend aussi une première confirmation « plus tard » effacée depuis (vérifié). Dans les 7 jours, un seul geste suffit alors pour allumer.
3. Restaurer rend aux comptes le rôle et le mot de passe de la copie. L'aperçu montre les rôles.
4. Valider une réponse requise peut faire ressortir une fiche allumée mais retenue (décision 5). L'écran ne prévient pas à ce moment-là.
5. Une copie préparée puis abandonnée reste en clair dans le dossier de données jusqu'à la préparation suivante.
6. Bouton simple coupé (allumer, éteindre, rappel) : page d'erreur, comme avant. Une date de rappel est à retaper.
7. Des étiquettes « Été » et « été » déjà créées restent deux : utilisez « Réunir ».
8. Au téléphone, texte doublé, le menu prend encore un quart de l'écran. Les doutes de `audit-1.md` non cités ici restent ouverts.

**Suite donnée après la relecture** : points 1 et 2 corrigés (un partage repris à l'assistant et une première confirmation effacée ne reviennent plus). Les essais par l'écran sont maintenant jouables sous Windows.

## Pas testé

- Image Docker, compose et Caddy (pas de Docker ici). Le HTTPS a été joué avec un petit mandataire local et un certificat d'essai.
- Windows et ses scripts, Node 24, la CI avec ses actions figées (elle ne tourne que sur une demande de fusion ou `main`).
- Firefox, Safari, un vrai téléphone, un lecteur d'écran, un vrai hébergement.
- Coupure de courant, disque plein, commande du serveur lancée pendant une restauration à l'écran.

## Avis

**Prête pour un usage réel sur un PC**, avec trois précautions : démarrer une fois avec Node 24 sous Windows, copier les sauvegardes ailleurs, faire un essai de restauration avant d'y mettre l'essentiel.

**Pas encore prête pour une mise en ligne.** Il faut d'abord : la CI et la tâche `Images` vertes sur ce code, un essai complet derrière Caddy avec un vrai certificat, le double facteur sur chaque compte, une copie chiffrée hors du serveur, et une décision sur les points 1 à 3.
