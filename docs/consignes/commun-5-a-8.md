# Consigne commune aux lots 5 à 8

1. Lisez aussi docs/DECISIONS.md : ces décisions valent autant que la spécification.
2. Essais par l'écran : utilisez apps/console/e2e/commun.ts (test, entrerComme, regarder). Construisez (`pnpm build`), puis `pnpm --filter console e2e`. Vos fichiers s'appellent e2e/<lot>-*.spec.ts. S'il manque quelque chose à commun.ts, faites-le dans votre fichier et dites-le.
3. L'assistant et le lecteur : un essai par action, appelée directement, sans passer par l'écran.
4. Un écran se comprend seul en cinq secondes : ce qui se passe, ce qui bloque, le geste suivant. Peu de texte. Un seul bouton principal. Aucun mot technique.
5. Regardez vraiment vos captures (outil Read sur le fichier .png), à 1280 et à 375 px, et corrigez.
6. Avant de livrer : `git fetch`, réunissez origin/main dans votre branche, relancez tout.
7. Seul le lot 7 ajoute une migration (002).
8. Si un essai échoue sans que vous trouviez pourquoi, écrivez-le dans votre note. Ne supprimez pas l'essai.
