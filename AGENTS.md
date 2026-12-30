# Règles du dépôt

1. **Dépôt public.** Jamais de donnée réelle : ni nom de personne ou d'entreprise réelle, ni texte de marque, ni chemin de PC, ni adresse, ni secret. Les exemples utilisent « Camille Exemple » et le domaine `exemple.test`.
2. Interface, commentaires, messages de commit et documentation en **français simple**. Phrases courtes. Vouvoiement.
3. Les règles métier vivent **uniquement** dans `packages/noyau`. Un écran ou une route n'en réécrit jamais une : il l'appelle.
4. `packages/noyau/src/types.ts` est le contrat commun. Le changer = le dire dans la description de la PR.
5. `apps/site` n'importe rien de `apps/console` et ne lit que l'export public.
6. Rien ne s'allume, ne se publie ni ne s'envoie tout seul. Aucun accès aux réseaux sociaux. Aucun appel réseau sortant depuis la console.
7. Toute action qui modifie : vérification de session et de rôle côté serveur, validation Zod, écriture dans l'historique, dans une même transaction.
8. Test d'abord : chaque règle a un test qui échoue si on casse la règle. Ne jamais affaiblir un test pour le faire passer.
9. Avant de pousser : `pnpm verifier` (types, lint, tests unitaires).
10. Une branche par lot. Ne touchez pas aux dossiers d'un autre lot. Pas de fusion vers `main` par une routine.
11. Captures : chaque application enregistre ses écrans clés dans `apps/<nom>/captures` pendant `pnpm e2e` (données fictives). La CI les garde 7 jours. Regardez-les.
12. Accessibilité : clavier, focus visible, libellés, contraste 4,5:1 au moins, cibles de 44 px au téléphone.
