# Lots

Chaque lot a ses dossiers. On ne touche pas à ceux des autres. Fichiers communs (racine, `types.ts`) : le moins possible, et dit dans la PR.

| Lot | Branche | Dossiers |
|---|---|---|
| 1 Noyau | `lot/noyau` | `packages/noyau` |
| 2 Socle console | `lot/socle` | `apps/console` (projet, base, dépôts de données, comptes, sessions, rôles, gabarit, composants) |
| 3 Site public | `lot/site` | `apps/site` |
| 4 Données | `lot/donnees` | `packages/donnees` (formats, import, export, chiffrement : fonctions pures sur objets et octets, sans SQLite) |
| 5 Bibliothèque et fiche | `lot/fiches` | `apps/console/src/app/(prive)/bibliotheque`, `fiches` |
| 6 Aujourd'hui, usages, sorties | `lot/suivi` | `apps/console/src/app/(prive)/page.tsx`, `usages`, `sorties` |
| 7 Écran données et réglages | `lot/reglages` | `apps/console/src/app/(prive)/donnees`, `reglages` |
| 8 Mise en service | `lot/service` | `Dockerfile`, `docker/`, `docs/exploitation` |
| 9 Recettes par l'écran | `lot/recettes` | `apps/console/e2e`, `apps/site/e2e` |
| 12 Images des fiches | `lot/photos` | noyau, donnees et console, migration 003 (`docs/consignes/lot-12-photos.md`) |

Essais par l'écran de la console : `apps/console/e2e/commun.ts` existe déjà (une console et une base par essai). Chaque lot ajoute SES fichiers `e2e/<lot>-*.spec.ts` et ne modifie ni `commun.ts` ni `playwright.config.ts`. Une seule migration à la fois : seul le lot 7 en ajoute une (002).

Lots 1 à 4 ensemble. Puis 5 à 8 ensemble. Puis 9, relectures et corrections.

## Fonctions que le noyau doit exporter (contrat pour les autres lots)

```ts
statut(f: Fiche): 'reserve' | 'a_valider' | 'pret' | 'allume' | 'archive'
versionValidee(f: Fiche): Version | null            // la dernière validée
versionEnAttente(f: Fiche): Version | null          // plus récente que la validée
visiblePour(f: Fiche, role: Role): boolean
peutChangerNiveau(f: Fiche, vers: Niveau, role: Role): Resultat<Niveau>
validerVersion(f: Fiche, numero: number, role: Role, par: string, maintenant: Instant): Resultat<Fiche>
modifierTexte(f: Fiche, texte: string, par: string, maintenant: Instant): Resultat<Fiche>
revenirA(f: Fiche, numero: number, par: string, maintenant: Instant): Resultat<Fiche>
blocagesAllumage(f: Fiche, ctx: ContexteAllumage): Blocage[]    // TOUTES les raisons
confirmerPlusTard(f: Fiche, ctx: ContexteAllumage): Resultat<Fiche>
allumer(f: Fiche, ctx: ContexteAllumage): Resultat<Fiche>
allumerGroupe(fs: Fiche[], ctx: ContexteAllumage): Resultat<Fiche[]>  // tout ou rien
eteindre(f: Fiche, ctx: { role: Role; maintenant: Instant }): Resultat<Fiche>
archiver(f: Fiche, ctx: { role: Role; maintenant: Instant }): Resultat<Fiche>
dependantsAllumes(numero: string, toutes: Fiche[]): string[]
prochainAllumagePossible(dernier: Instant | null, maintenant: Instant): Jour
exportables(toutes: Fiche[], maintenant: Instant): Fiche[]      // allumées, validées, droits valables, dépendances exportables
construireExport(toutes: Fiche[], maintenant: Instant): ExportPublic
schemaExportPublic  // Zod strict
jourParis(i: Instant): Jour
interface ContexteAllumage { role: Role; maintenant: Instant; fiches: Fiche[]; dernierAllumage: Instant | null }
```
