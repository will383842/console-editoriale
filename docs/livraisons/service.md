# Lot 8 — Mise en service

## Fait
- Windows : `scripts/demarrer.ps1` et `arreter.ps1`.
- Images console (`Dockerfile`) et site (`docker/site.Dockerfile`), compose local et HTTPS.
- Commandes du serveur : sauvegarder, restaurer, mot de passe perdu, contrôle avant mise en ligne.
- Tâche `Images` : essai des images, failles connues (Grype), Windows. Rien n'est publié.
- Pages dans `docs/exploitation`.

## Vérifié
- `pnpm verifier` et `pnpm build` ; 10 essais des outils sur une vraie base temporaire.
- `pnpm --filter outils essai:image` : compte, fiche, sauvegarde, destruction, restauration, mot de passe, site. Captures à 1280 et 375 px.
- Sur GitHub (commit f195963) : essai des images, aucune faille grave corrigeable, Windows PowerShell 5.1.
- HTTPS avec certificats locaux : refus sans compte, puis connexion avec double facteur.

## Fichiers communs modifiés
- `pnpm-workspace.yaml` (ajoute `scripts`), `pnpm-lock.yaml`, `.dockerignore`, `.github/workflows/images.yml`.

## À savoir avant de fusionner
- **Mise en ligne** : activer le double facteur demande l'écran « Réglages » (lot 7). Sans lui, elle reste refusée.
- L'export public se prend à l'écran « Données » (lot 7).
- La fiche de l'essai est ajoutée et relue par le code du serveur : les écrans des fiches ne sont pas dans `main`.
- Le double facteur est contrôlé à la mise en ligne, pas à chaque création de compte.
- La mise à jour du système dans les images se désactive avec `--build-arg CORRECTIFS=non` (active par défaut).
- `verifier.yml` (autre lot) utilise des actions non figées par empreinte.
