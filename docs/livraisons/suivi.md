# Livraison : lot 6, Aujourd'hui, usages, sorties

## Fait
- **Aujourd'hui** : compteurs selon le rôle, prochain allumage, dernière sauvegarde, un seul geste proposé.
  Listes : éteintes encore en ligne, allumées mais retenues (avec la raison), à valider, rappels, droits (60 jours), allumées.
- **Où c'est sorti** : par support ou par fiche, ajouter un lien, « tiers, non maîtrisé », marquer comme retiré, alerte.
- **Préparer une sortie** : support, fiches exportables, aperçu, Copier (avec repli), « C'est publié ».
- **Lecteur** : l'aperçu de l'export public seulement.
- Essais : `tests/suivi.test.ts` (les quatre actions appelées directement), `e2e/suivi-ecrans.spec.ts` (1280 et 375 px).
  `e2e/suivi-preparer.ts` ajoute les fiches fictives de ces essais (rien changé à `commun.ts`).

## Choix
- Le texte copié et enregistré : les mots validés, puis le lien public. Le titre est montré, pas copié.
- « C'est publié » est refusé si la fiche ou le texte a changé depuis l'affichage, ou si la sortie est déjà notée.
- Sortie ajoutée à la main : texte validé, sinon dernier texte écrit (une reprise par un tiers peut précéder la validation).
- L'alerte vise aussi les fiches retenues et archivées encore en ligne.
- Droits : les dates déjà passées restent listées. Les fiches « jamais » n'y sont pas.

## Limites
- Aujourd'hui montre 20 lignes par liste, puis « Et N autres ». Les sorties sont paginées.
- Aujourd'hui et Sorties lisent toutes les fiches à chaque affichage : vitesse non mesurée sur des milliers de fiches.
- Les liens mènent à l'écran de fiche du lot 5, encore vide sur cette branche.
- `completerLien` écrit la table `usages` depuis `usages/gestes.ts` : à déplacer dans `serveur/usages.ts` si souhaité.
- Après une action, le titre de l'onglet revient avec un léger retard (Next).
- La recherche de « Sorties » porte sur le numéro, le titre et le texte.
