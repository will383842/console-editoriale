# Lot 3 — Site public (`apps/site`)

## Fait
- Next.js 16 en export statique. Il lit le seul fichier `EXPORT_PUBLIC` ; absent, invalide ou vide : « Site en préparation », noindex.
- Accueil, parcours, presse, prises de parole, articles, contact, mentions légales, entrées par public. Sans contenu, pas de page.
- Aucun JavaScript, cookie ni tiers. Données structurées, sitemap, robots, image de partage. Tests unitaires et navigateur (axe).

## Réglages (lus à la construction)
`EXPORT_PUBLIC`, `NOM_AFFICHE`, `SITE_URL`, `SITE_INDEXABLE=oui`, `CONTACT_ADRESSE` (courriel), `MENTIONS_LEGALES` (texte).

## Commandes (Node 24, dans `apps/site`)
`pnpm build` (sortie `out/`), `pnpm start` (essai local), `pnpm test`, `pnpm e2e`.

## Choix
- Les scripts de Next sont retirés après la construction (`scripts/apres-build.ts`).
- Indexation : il faut aussi `SITE_URL`. Les pages « par public » ne sont jamais indexées.
- Un lien non http/https ou un champ en trop fait refuser tout le fichier.
- Un type ajouté dans la console s'affiche à l'accueil, sous « À découvrir ».
- En préparation, les mentions légales restent si elles sont fournies.

## Limites
- En-têtes HTTP (CSP, frame-ancestors, cache) : à poser par l'hébergeur (lot 8). Une CSP de secours est dans la page.
- Schéma local : à remplacer par `schemaExportPublic` du noyau.
- CLS 0 : au tout premier affichage sur réseau très lent, la police de secours reste.
- Vitesse mesurée dans Chromium avec réseau et processeur ralentis, pas sur un vrai téléphone.

## Doutes sur la spécification
- Les valeurs exactes de `type` dans l'export ne sont pas fixées. Le site accepte accents, espaces ou tirets : à confirmer avec le lot 2.
- « Témoignage » est rangé dans le parcours, « conférence » dans les prises de parole.
