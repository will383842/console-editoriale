# Livraison : lot 1, noyau

**Fait** : toutes les fonctions de `docs/LOTS.md`, pures, dans `packages/noyau`. Tests par règle et par propriétés.
En plus : `changerNiveau`, `vuePour`, `blocagesGroupe`, fonctions de dates, deux constantes de délai.
**Contrat** : `types.ts` gagne le code de blocage `niveau_non_voisin` (à dire dans la PR).

**Choix**
- Les 14 jours et les 7 jours se comptent en jours du calendrier de Paris. Les droits valent jusqu'au dernier jour compris.
- L'export revérifie accord, droits, réponses et dépendances. Une dépendance hors export compte comme éteinte.
- Changer de niveau (`changerNiveau`) ou éteindre efface la première confirmation.
- Une fiche allumée ne passe pas à « jamais » sans être éteinte.
- Un « groupe » d'une seule fiche ne lève pas la cadence. Seul le propriétaire archive.
- Liens refusés aussi : avec espace, ou avec identifiant et mot de passe dans l'adresse.

**Limites, pour les lots 2 et suivants**
- `modifierTexte` et `revenirA` ne reçoivent pas de rôle : la console doit le vérifier (`visiblePour`, et pas de lecteur).
- La console fournit `dernierAllumage`, et toutes les fiches dans `ctx.fiches`.
- Appliquez un niveau avec `changerNiveau`, pas seulement `peutChangerNiveau`.

**Commandes** (Node 24) : `pnpm install --frozen-lockfile`, puis `pnpm verifier`.

**Doutes sur la spécification**
- Fiche allumée : valider une nouvelle version la rend publique sans nouvel allumage. Est-ce voulu ?
- Fiche allumée passée à « plus tard » : elle reste publique, sans double confirmation.
- Droits prolongés ou dépendance rallumée : la fiche revient seule dans l'export.
- Droits « remplis » : titulaire et usage permis. La pièce n'est pas exigée.
- « Réponses requises » : lues comme des numéros de fiches, qui doivent avoir une version validée.
