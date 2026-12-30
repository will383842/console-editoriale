/** Commande : refuse la mise en ligne sans HTTPS ou sans double facteur. */
import { dossier, lancer, ouvrirExistante, Refus } from './outils/commun';
import { obstaclesMiseEnLigne } from './outils/comptes';

await lancer(async () => {
  const db = ouvrirExistante(dossier());
  try {
    const obstacles = obstaclesMiseEnLigne(db, process.env.ORIGINE_CONSOLE);
    if (obstacles.length > 0) throw new Refus(['Mise en ligne refusée :', ...obstacles].join('\n- '));
    console.log('Contrôle réussi : la mise en ligne est possible.');
  } finally {
    db.close();
  }
});
