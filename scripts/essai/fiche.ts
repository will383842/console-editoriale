/**
 * Pour l'essai de l'image seulement (jamais dans l'image) : ajoute ou relit une
 * fiche FICTIVE, par la même porte que les écrans.
 *   node fiche.mjs ajouter "Titre"   |   node fiche.mjs lire VID-0001
 */
import { ouvrirBase } from '../../apps/console/src/serveur/base';
import { executer } from '../../apps/console/src/serveur/executer';
import { creerFiche, lireFiche } from '../../apps/console/src/serveur/fiches';
import { creerSession, lireSession } from '../../apps/console/src/serveur/sessions';

const [geste, valeur = ''] = process.argv.slice(2);
const base = await ouvrirBase();
try {
  const compte = base.db.prepare("SELECT id FROM comptes WHERE role = 'proprietaire'").get() as { id: string };
  const jeton = creerSession(base.db, compte.id);
  if (geste === 'ajouter') {
    const demande = { jeton, origine: 'http://essai.exemple.test', hote: 'essai.exemple.test' };
    const lue = executer(base, demande, { nom: 'fiche.creer', roles: ['proprietaire'] }, (e) =>
      creerFiche(e, { type: 'video', titre: valeur }),
    );
    console.log(lue.fiche.numero);
  } else {
    const session = lireSession(base.db, jeton)!;
    console.log(lireFiche({ db: base.db, session }, valeur)?.fiche.titre ?? '');
  }
  await base.sauvegardeur.attendre();
} finally {
  base.fermer();
}
