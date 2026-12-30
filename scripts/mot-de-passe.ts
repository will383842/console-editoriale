/**
 * Commande : mot de passe perdu. À lancer sur le serveur.
 *   mot-de-passe <identifiant> [--retirer-double-facteur]
 * Le nouveau mot de passe est demandé, jamais écrit dans la commande.
 */
import { createInterface } from 'node:readline';
import { Writable } from 'node:stream';
import { dossier, lancer, ouvrirExistante, Refus } from './outils/commun';
import { changerMotDePasseSurLeServeur, listerIdentifiants } from './outils/comptes';

/** Au clavier : deux saisies cachées. Sinon : la première ligne reçue. */
async function demander(): Promise<string> {
  if (!process.stdin.isTTY) {
    const lignes = createInterface({ input: process.stdin });
    for await (const ligne of lignes) return ligne;
    return '';
  }
  const muet = new Writable({ write: (_morceau, _codage, suite) => suite() });
  const clavier = createInterface({ input: process.stdin, output: muet, terminal: true });
  const saisir = (invite: string) =>
    new Promise<string>((resoudre) => {
      process.stdout.write(invite);
      clavier.question('', (reponse) => {
        process.stdout.write('\n');
        resoudre(reponse);
      });
    });
  try {
    const premier = await saisir('Nouveau mot de passe (12 caractères au moins) : ');
    if ((await saisir('Le même, encore une fois : ')) !== premier) {
      throw new Refus('Les deux saisies sont différentes. Rien n’a changé.');
    }
    return premier;
  } finally {
    clavier.close();
  }
}

await lancer(async () => {
  const arguments_ = process.argv.slice(2);
  const identifiant = arguments_.find((a) => !a.startsWith('--'));
  const db = ouvrirExistante(dossier());
  try {
    if (!identifiant) {
      throw new Refus(`Indiquez l’identifiant. Comptes : ${listerIdentifiants(db).join(', ') || 'aucun'}`);
    }
    await changerMotDePasseSurLeServeur(db, {
      identifiant,
      motDePasse: await demander(),
      retirerDoubleFacteur: arguments_.includes('--retirer-double-facteur'),
    });
    console.log('Mot de passe changé. Les sessions ouvertes de ce compte sont fermées.');
  } finally {
    db.close();
  }
});
