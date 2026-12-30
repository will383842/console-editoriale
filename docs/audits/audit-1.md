# Audit 1 : règles, socle et données

Base : `origin/main` (9add5b4). Branche : `audit/1`. Données fictives. Lignes citées : celles de la branche.
**Bilan** : aucune fiche interdite n'a pu entrer dans l'export public. Aucun contournement de connexion trouvé. 11 défauts certains, tous corrigés, un commit chacun. 2 défauts d'essais corrigés. Restent des choix à faire (partie 2).

## 1. Défauts certains, corrigés
Preuve : essais `audit-1.test.ts` de chaque paquet et `proxy.test.ts`, rouges avant, verts après.

| Gravité | Où | Scénario | Corrigé |
|---|---|---|---|
| Moyenne | `packages/noyau/src/allumage.ts:69` | `blocagesAllumage` pour l'assistant : une dépendance cachée donnait « dépendance éteinte » sans numéro. Une réponse requise d'une fiche non partagée était annoncée. Il devinait ce qu'il ne doit pas voir. | Oui |
| Moyenne | `apps/console/src/serveur/sauvegarde.ts:105` | Une sauvegarde échoue (disque plein) : elle n'était pas reprise avant un autre changement. | Oui |
| Moyenne | `apps/console/src/serveur/sauvegarde.ts:34` | 50 copies, puis l'horloge recule : la nouvelle copie passait pour la plus vieille et était effacée aussitôt. | Oui |
| Moyenne | `packages/donnees/src/import.ts:311` | Les usages d'une fiche non remplacée ou écartée n'étaient pas repris, sans un mot dans l'aperçu. | Oui, l'aperçu le dit |
| Faible | `apps/console/src/serveur/sauvegarde.ts:50` | Arrêt brutal pendant une copie : le fichier `.partiel` (base entière) restait pour toujours. | Oui, après 1 h |
| Faible | `packages/donnees/src/import.ts:270` | Activation v4 sur une fiche présente : « moment » n'était ni écrit ni signalé. | Oui, signalé |
| Faible | `packages/donnees/src/sources.ts:74` | Au-delà de 1000 champs ignorés, les suivants disparaissaient sans être comptés. | Oui, comptés |
| Faible | `apps/console/src/proxy.ts:30` | `/favicon.ico-x`, `/_next/staticx` : page 404 sans politique de contenu (vu sur la console construite). | Oui |
| Faible | `apps/console/src/serveur/fiches.ts:220` | Recherche « été » collée avec des accents décomposés : rien trouvé. | Oui |
| Faible | `apps/console/src/serveur/fiches.ts:391` | Import avec versions 2 puis 1 : la recherche portait sur l'ancien texte. | Oui |
| Faible | `apps/console/src/serveur/usages.ts:47`, `journal.ts:45` | Page `1e300` : erreur SQLite au lieu d'une liste vide. | Oui |

**Essais qui ne prouvaient rien**
- `fc.assert` rend une promesse dans la version installée ; 7 essais sur 8 ne l'attendaient pas. Ils s'affichaient verts même en échec. Seul le code de sortie de Vitest rattrapait l'erreur. Corrigé.
- « Un rappel échu n'allume rien » relisait sa propre donnée. Corrigé.
- 38 sabotages du code, un par un : 19 passaient inaperçus. J'ai ajouté des essais (`audit-1-preuves.test.ts` et suites `audit-1`). Restent 4 : 2 sans effet réel (clés étrangères déjà actives par défaut, copie du groupe), la liste des fiches absentes quand il y en a plusieurs dans le message, et la borne mémoire du déchiffrement (`chiffrement.ts:54`), sans essai.

## 2. Doutes et choix, non corrigés
| Gravité | Où | Point |
|---|---|---|
| Moyenne | lot 7, restauration | Remettre une vieille copie **rallume** ce qui était éteint depuis, rend valides les codes de secours utilisés et peut rouvrir des sessions. À décider : tout éteindre à la restauration ; fermer les sessions (`fermerToutesLesSessions` existe). |
| Moyenne | site public | Droits expirés ou dépendance éteinte : la fiche sort de l'export, mais un site déjà construit la montre jusqu'à la prochaine construction. |
| Moyenne | `origine.ts:25` | Sans `ORIGINE_CONSOLE`, un nom étranger qui pointe vers la machine est accepté (origine = hôte). Le cookie n'est pas envoyé : seuls la connexion et le premier démarrage sont exposés. Conseil : toujours régler `ORIGINE_CONSOLE`. Mal écrite, elle bloque toute écriture avec une erreur peu claire. |
| Moyenne | `base.ts:74` | `synchronous = NORMAL` : une coupure de courant peut perdre les derniers gestes, dont « éteindre ». `FULL` l'éviterait. |
| Faible | `fiches.ts:371` | L'assistant écrit « dossier » et relit « Dossier » : il devine une étiquette ou un support d'une fiche cachée. Il faut une migration. |
| Faible | `reglages.ts:61` | `listerSupports` ne filtre pas par rôle : ne pas le montrer tel quel à l'assistant (lots 5 et 6). |
| Faible | `fiches.ts:407` | Les trous dans les numéros laissent deviner le nombre de fiches cachées. Tient à la spécification. |
| Faible | `journal.ts:40` | L'assistant voit le nom des actions passées d'une fiche, même du temps où elle était cachée. Choisir des noms neutres. |
| Faible | `comptes.ts:248` | `verifierMonMotDePasse` n'a pas de limite d'essais. À ajouter quand le lot 7 l'appelle. |
| Faible | `sauvegarde.ts:92` | Arrêt dans la minute qui suit un changement : la base le garde, mais aucune copie avant le changement suivant. |
| Faible | `next.ts:14` | Cookie `session` sans préfixe `__Host-` : partagé avec les autres services du même hôte. |
| Faible | `allumage.ts:97` | « Plus tard » : les mots peuvent changer entre les deux confirmations. Faut-il tout refaire ? |
| Faible | `fiches.ts:297` | Rallumer la **même** fiche avant 14 jours est refusé. La spécification dit « un autre allumage ». |
| Faible | `complet.ts:70` | Un réglage nommé « site.phrase » est accepté, puis bloque tout l'export complet. De même un journal très long (64 Mio). |
| Faible | `import.ts:142` | Remplacer peut désarchiver une fiche ou sauter plusieurs niveaux. |
| Faible | `validation.ts:14` | « A-01 » et « a-01 » sont deux fiches. Un numéro importé énorme (`PHO-999999999999999`) décale toute la suite. Une version au numéro maximal empêche de modifier le texte. |
| Faible | `usages.ts:87` | Une date de retrait avant la date de sortie est acceptée. |

## 3. Vérifié et jugé bon
- **Export** : fiche non validée, éteinte, archivée, « jamais », droits expirés, accord ou réponse manquants, dépendance retirée en cascade, cycles. « Plus tard » sort seulement après double confirmation, voulu. Liste blanche stricte.
- **Rôles** : la visibilité SQL égale `vuePour` pour les trois rôles. Console construite : fiche cachée ou absente, même code 404 et même taille. Total, étiquettes, historique et usages filtrés.
- **Connexion** : un code ne sert qu'une fois, même en parallèle ; mot de passe changé pendant la vérification ; compte coupé ; deux premiers démarrages ensemble ; limites par compte et en tout. Même calcul scrypt pour un compte inconnu (lu, non chronométré).
- **Écritures** : origine, session, rôle, puis transaction immédiate. Conflit de révision. Pas d'adresse de retour choisie par le visiteur.
- **Base** : 12 arrêts forcés pendant des écritures et des copies, sur une base d'essai à part : 0 base et 0 copie incohérente sur 60 copies lues. Migrations annulées en bloc.
- **Temps** : jours de Paris et passage à l'heure d'été, 7 et 14 jours. L'heure d'hiver suit le même calcul (lu).
- **Données** : aller-retour JSON et CSV (300 tirages), clés dangereuses, imbrication, doublons, en-tête chiffré authentifié. Un import n'allume rien.

## 4. Pas vérifié
- Restauration, écran d'import et écriture en base d'un import : pas encore écrits (lot 7).
- Un vrai mandataire HTTPS, une vraie coupure de courant, un vrai disque plein.
- Mesure statistique des temps de réponse. Failles connues des dépendances.
- Node 24 : l'audit a tourné avec Node 22. La CI utilise sa propre version.
- Droits du dossier de données s'il existe déjà (créé en 0700 sinon). Tenue à 20 000 fiches.
- Le site public, sauf son schéma. Les branches des lots 5 à 8.
