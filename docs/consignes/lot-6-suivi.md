Lisez AGENTS.md, docs/SPECIFICATION.md, docs/LOTS.md, docs/livraisons/*.md et packages/noyau/src, puis réalisez le LOT 6 « Aujourd'hui, usages, sorties » en entier. Branche : lot/suivi, créée depuis origin/main. Dossiers : apps/console/src/app/(prive)/page.tsx, usages et sorties (plus pnpm-lock.yaml, et des composants communs seulement si rien n'existe).

À livrer :
1. Aujourd'hui : ce qui est allumé, ce qui attend votre oui, rappels du jour et en retard, droits qui expirent sous 60 jours, prochaine date d'allumage possible, date de la dernière sauvegarde. Chaque ligne mène à la fiche. Compteurs justes selon le rôle.
2. Où c'est sorti : par support et par fiche, ajouter un lien, « tiers, non maîtrisé », marquer comme retiré, alerte sur une fiche éteinte encore en ligne quelque part.
3. Préparer une sortie : choisir un support ; seulement les fiches exportables (fonction exportables du noyau) ; aperçu exact ; Copier (avec repli si le presse-papiers est refusé) ; « C'est publié » enregistre l'usage avec le texte exact, la version, le lien et la date. Rien n'est publié par la console.
4. Le lecteur ne voit que l'aperçu de l'export public.

Tests d'intégration sur une vraie base temporaire, puis essai réel dans un navigateur Playwright (ordinateur 1280 px et téléphone 375 px) avec les données fictives. Regardez vos captures et corrigez ce qui est laid, coupé ou confus. Textes simples, vouvoiement, aucun mot technique à l'écran.

Commitez et poussez à chaque étape sur lot/suivi. Ne fusionnez pas, n'ouvrez pas de PR. À la fin : pnpm verifier et pnpm build verts, puis docs/livraisons/suivi.md (30 lignes au plus).
