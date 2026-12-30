# Lot 7 — Données et réglages (`apps/console`)

## Fait
- `/donnees` : export complet, tableau CSV, export public (écrit aussi `EXPORT_PUBLIC`, d'un seul coup), copie chiffrée, sauvegardes.
- Import avec aperçu puis confirmation. Restauration avec aperçu et mot `RESTAURER`.
- `/reglages` : double facteur (code dessiné ici), mot de passe, comptes, sessions, types, étiquettes. Invitation : `/invitation/<jeton>`.
- Migration `002-invitations`. Essais : `tests/reglages-*.test.ts`, `e2e/reglages-*.spec.ts`.

## Fichiers communs touchés
- `next.config.ts` : paquet données, envois jusqu'à 61 Mo (le réglage vaut aussi pour la connexion).
- `package.json`, `pnpm-lock.yaml` : `@console/donnees`, `qrcode-generator`.
- Nouveaux : `composants/Onglets`, `app/invitation`. `tests/base.test.ts` : numéros des fausses migrations après 002.
- `types.ts` : inchangé.

## Choix (à confirmer)
- **Restaurer n'allume rien** : ne reste allumé que ce qui sort déjà aujourd'hui, à l'identique. Sur une console vide, tout arrive éteint.
- La restauration garde les compteurs de numéros, la date du dernier allumage et les comptes coupés. Elle annule les liens en attente.
- Les autres comptes, mots de passe et doubles facteurs redeviennent ceux de la copie.
- Import qui remplace : le niveau ne saute pas deux crans, il reste le même.
- L'historique d'un export complet n'est repris que dans une console sans fiche.
- La règle « restaurer n'allume rien » est dans `donnees/serveur/restauration.ts` : sa place est peut-être dans le noyau.

## Limites
- Fichiers : 20 Mo à l'import, 60 Mo à la restauration. Une base plus grosse se restaure depuis la liste des sauvegardes.
- Un type masqué le reste seulement si l'écran d'ajout de fiche (lot 5) lit `actif`.
- Une invitation vaut 7 jours. Le lien n'est montré qu'une fois.
