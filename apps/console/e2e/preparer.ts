/** Crée une base FICTIVE pour un essai : un compte de chaque rôle, une session ouverte pour chacun, des fiches. */
import type { Role } from '@console/noyau';
import { ouvrirBase } from '../src/serveur/base';
import { hacher } from '../src/serveur/mots-de-passe';
import { semer } from '../src/serveur/semences';
import { creerSession } from '../src/serveur/sessions';

const [dossier, nombre, motDePasse] = process.argv.slice(2);
if (!dossier || !nombre || !motDePasse) throw new Error('Il manque un argument.');

const base = await ouvrirBase({ dossier });
const empreinte = await hacher(motDePasse);
const jetons = {} as Record<Role, string>;
for (const [role, nom] of [
  ['proprietaire', 'Camille Exemple'],
  ['assistant', 'Dominique Essai'],
  ['lecteur', 'Claude Fictif'],
] as const) {
  base.db
    .prepare('INSERT INTO comptes (id, identifiant, nom, role, mot_de_passe, cree_le) VALUES (?, ?, ?, ?, ?, ?)')
    .run(role, role, nom, role, empreinte, new Date().toISOString());
  jetons[role] = creerSession(base.db, role);
}
if (Number(nombre) > 0) semer(base, Number(nombre));
await base.sauvegardeur.attendre();
base.fermer();
process.stdout.write(JSON.stringify(jetons));
