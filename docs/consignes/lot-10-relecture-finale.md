Lisez AGENTS.md, docs/SPECIFICATION.md, docs/DECISIONS.md, docs/audits, docs/recettes et docs/livraisons. Branche : lot/finale, créée depuis origin/lot/reunion-9 (contenu à venir de main). Données fictives seulement (« Camille Exemple », `exemple.test`).

Vous faites la DERNIÈRE relecture avant usage réel, avec un œil neuf : ne tenez aucun bilan pour vrai sans l'avoir vérifié dans le code ou en marche. Question centrale : par quel chemin une fiche non validée, éteinte, « plus tard », « jamais » ou aux droits expirés pourrait-elle sortir (export, site, assistant, journal, import, restauration, copie, messages d'erreur) ?

1. Relisez sous quatre angles : règles d'allumage, sécurité (comptes, sessions, actions, fichiers envoyés, conteneur), données (transactions, migrations, copie et restauration), clarté des écrans.
2. Pour chaque défaut confirmé : un essai qui échoue, puis la correction minimale, un commit par sujet. Ne changez pas les règles métier ; une hésitation va dans le rapport.
3. Traitez ces points déjà connus :
   - après « Éteindre », dire clairement que le site déjà en ligne ne change qu'après un nouvel export et une reconstruction ; même rappel sur « Aujourd'hui » pour des droits expirés ;
   - ne pas proposer « Confirmer une première fois » quand d'autres raisons bloquent la fiche ;
   - app/error.tsx ne doit pas ouvrir une seconde zone principale dans l'espace connecté ;
   - une fiche archivée doit pouvoir être désarchivée par l'écran, éteinte, sans jamais se rallumer, et un import ne doit pas désarchiver en silence ;
   - étiquettes : « Presse » et « presse » ne font qu'une ;
   - usages : refuser une date de retrait avant la date de sortie ;
   - import : refuser un numéro de fiche démesuré ;
   - cookie de session : préfixe `__Host-` en HTTPS, sans casser l'usage local en HTTP ;
   - actions GitHub figées par empreinte complète, avec la version en commentaire.
4. Essayez un import de 74 fiches éteintes (types nouveaux compris, une seule déjà validée) par l'écran, puis vérifiez : 0 allumée, 1 validée, rien dans l'export public.

À la fin : pnpm verifier, pnpm build et pnpm e2e verts, puis docs/audits/finale.md (60 lignes au plus) : défauts trouvés (gravité, preuve, correction), points laissés, ce qui n'a pas été testé, et votre avis : prête ou non pour un usage réel sur un PC, et ce qu'il faudrait de plus pour une mise en ligne.

Commitez et poussez à chaque étape sur lot/finale. Ne fusionnez pas, n'ouvrez pas de PR.
