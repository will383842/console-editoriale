# Lot 2 — Socle console (`apps/console`)

## Commandes (Node 24)
`pnpm dev`, `pnpm build` puis `pnpm start`, `pnpm test`, `pnpm --filter console semer [nombre]` (base vide seulement).
Réglages : `DONNEES_DIR`, `HOTE` (défaut 127.0.0.1), `PORT`, `ORIGINE_CONSOLE` (derrière un mandataire HTTPS).

## Lire (page serveur) : toujours `exigerSession` en tête
```ts
const lecture = await exigerSession(EQUIPE);            // aussi TOUS, PROPRIETAIRE
const lue = lireFiche(lecture, numero);                 // null si absente OU invisible → notFound()
const page = listerFiches(lecture, { recherche, type, niveau, page: 2 });
```
Aussi : `compterEtiquettes`, `listerUsages`, `lireJournal`, `listerTypes(db)`, `listerSupports(db)`, `lireReglage(db, cle)`.

## Écrire : une action serveur, toujours par `executerAction`
```ts
'use server';
await executerAction({ nom: 'fiche.texte', roles: EQUIPE }, (e) => {   // fonction synchrone
  const lue = lireFiche(e, numero);
  if (!lue) throw new Introuvable();
  const r = modifierTexte(lue.fiche, texte, e.session.compte.identifiant, e.maintenant); // noyau
  if (!r.ok) throw new Refus(r.blocages);               // lever = rien n'est écrit
  enregistrerFiche(e, r.valeur, revisionAffichee);      // `Conflit` si la fiche a changé
});
```
Il vérifie origine, session et rôle, ouvre la transaction, écrit l'historique, sauvegarde. Erreurs à montrer : `ErreurConsole`.
Mot de passe : `hacher()` AVANT `executerAction`, puis `creerCompte` ou `changerMotDePasse`.
Formulaires : bouton `BoutonEnvoi` (ou `Confirmation`), sinon un envoi avant chargement de la page échoue.

## Choix
- `chargerToutesLesFiches(db)` ignore les rôles : pour les règles du noyau et l'export, jamais pour l'affichage.
- L'assistant ne change ni niveau, ni allumage, ni archive, ni partage, ni validation. Sur une fiche allumée, il ne change rien de ce qui part dans l'export. Ce qu'il ne voit pas est conservé.
- Chaque passage à « allumée » est noté (`dernierAllumage`). Fiches, versions validées et journal protégés par déclencheurs SQL.
- Sessions : 12 h, 2 h sans activité. Essais : 5 par identifiant et 50 en tout par quart d'heure.
- `pnpm-workspace.yaml` (commun) : autorise le script d'installation de `better-sqlite3` et `esbuild`.

## À faire après la fusion du noyau
- Dans `src/serveur/statut.ts` : `export { statut as statutDe } from '@console/noyau';` (garder le type `CalculStatut`). Sans cela, le filtre `statut` ne trouve rien.
- Vérifié à l'essai avec `lot/noyau` : ma visibilité SQL donne le même résultat que `vuePour`.

## Limites
- Écrans vides : lots 5, 6, 7. Le lien d'invitation du lot 7 n'existe pas (table à ajouter : migration 002).
- Le secret TOTP et les sauvegardes ne sont pas chiffrés : protégez le dossier de données.
- Un attaquant qui atteint la console peut bloquer la connexion 15 minutes.
- La console demande JavaScript.

## Doute sur la spécification
- Titre public, lien, auteur, publics et supports ne sont pas versionnés : « Valider les mots » ne les couvre pas.
