/**
 * États qu'aucun écran ne permet de saisir, mais qu'un import ou le temps peut laisser.
 * Données FICTIVES. Usage : preparer.ts <dossier> <recette>
 */
import type { Fiche } from '@console/noyau';
import { ouvrirBase } from '../src/serveur/base';
import { executer } from '../src/serveur/executer';
import { creerFiche, type NouvelleFiche } from '../src/serveur/fiches';
import { creerSession } from '../src/serveur/sessions';

const [dossier, recette] = process.argv.slice(2);
if (!dossier || !recette) throw new Error('Il manque un argument.');

const base = await ouvrirBase({ dossier });
const demande = { jeton: creerSession(base.db, 'proprietaire'), origine: 'http://x', hote: 'x' };
const creer = (saisie: NouvelleFiche) =>
  executer(base, demande, { nom: 'essai.preparer', roles: ['proprietaire'] }, (e) => creerFiche(e, saisie).fiche.numero);
const version = (texte: string): Fiche['versions'] => [
  { numero: 1, textePublic: texte, creeeLe: new Date().toISOString(), creeePar: 'essai', valideeLe: new Date().toISOString(), valideePar: 'essai' },
];

let resultat: unknown = null;
if (recette === 'droits-manquants') {
  resultat = creer({
    type: 'preuve',
    titre: 'Contenu d’un tiers sans droits',
    versions: version('Texte inventé.'),
    droits: { contenuDeTiers: true, titulaire: null, usagePermis: null, piece: null, finLe: null },
  });
} else {
  throw new Error(`Recette inconnue : ${recette}`);
}
await base.sauvegardeur.attendre();
base.fermer();
process.stdout.write(JSON.stringify(resultat));
