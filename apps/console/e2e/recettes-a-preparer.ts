/**
 * États qu'aucun écran ne permet de saisir, mais qu'un import ou le temps peut laisser.
 * Données FICTIVES. Usage : preparer.ts <dossier> <recette>
 */
import type { Fiche } from '@console/noyau';
import { ouvrirBase } from '../src/serveur/base';
import { executer } from '../src/serveur/executer';
import { creerFiche, enregistrerFiche, lireFiche, type NouvelleFiche } from '../src/serveur/fiches';
import { empreinte } from '../src/serveur/jetons';
import { ajouterUsage } from '../src/serveur/usages';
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

/** Des fiches cachées à l'assistant (mots en « ZZCACHE ») et des fiches à manier. */
function roles() {
  const maintenant = new Date().toISOString();
  const cachee = (nom: string, niveau: Fiche['niveau']): NouvelleFiche => ({
    type: 'preuve',
    titre: `ZZCACHETITRE ${nom}`,
    titrePublic: `ZZCACHEPUBLIC ${nom}`,
    niveau,
    versions: version(`ZZCACHETEXTE ${nom}.`),
    resume: 'ZZCACHERESUME',
    source: 'ZZCACHESOURCE',
    auteur: 'ZZCACHEAUTEUR',
    signal: 'ZZCACHESIGNAL',
    risque: 'ZZCACHERISQUE',
    lien: 'https://exemple.test/ZZCACHELIEN',
    etiquettes: ['ZZCACHEETIQUETTE'],
    supports: ['ZZCACHESUPPORT'],
    rappelLe: maintenant.slice(0, 10),
  });
  const visible = (titre: string, plus: Partial<NouvelleFiche> = {}): NouvelleFiche => ({
    type: 'preuve', titre, versions: version(`Texte de ${titre}.`), ...plus,
  });
  const allumer = (numero: string) =>
    executer(base, demande, { nom: 'essai.preparer', roles: ['proprietaire'] }, (e) => {
      const lue = lireFiche(e, numero)!;
      enregistrerFiche(e, { ...lue.fiche, allumee: true, allumeeLe: maintenant }, lue.revision);
    });
  const sortie = (fiche: string, texteExact: string, lien: string | null, support = 'site') =>
    executer(base, demande, { nom: 'essai.preparer', roles: ['proprietaire'] }, (e) =>
      ajouterUsage(e, { fiche, versionNumero: 1, support, lien, texteExact, sortiLe: maintenant.slice(0, 10), tiersNonMaitrise: false }).id,
    );

  const lancee = creer(cachee('lancée', 'plus_tard'));
  const jamais = creer(cachee('jamais', 'jamais'));
  const aConfirmer = creer(cachee('à confirmer', 'plus_tard'));
  const socle = creer(visible('Socle allumé', { etiquettes: ['atelier'], supports: ['site'] }));
  const enAttente = creer(visible('Visible en attente', {
    etiquettes: ['essai'],
    risque: 'ZZCACHERISQUE',
    dependances: [jamais],
    reponsesRequises: [aConfirmer],
    versions: [
      ...version('Première version visible.'),
      { numero: 2, textePublic: 'Seconde version en attente.', creeeLe: maintenant, creeePar: 'essai', valideeLe: null, valideePar: null },
    ],
  }));
  const partagee = creer(visible('Partagée exprès', { niveau: 'plus_tard', partageeAvecAssistant: true }));
  const prete = creer(visible('Prête', { supports: ['site'] }));
  const groupeUne = creer(visible('Groupe une'));
  const groupeDeux = creer(visible('Groupe deux'));
  const aManier = creer(visible('À manier'));
  const dependantCache = creer({ ...cachee('dépendant', 'jamais'), dependances: [socle] });
  allumer(socle);
  allumer(lancee);
  // Aucun allumage récent : sinon la règle des 14 jours cacherait ce qu'on essaie.
  base.db.prepare('DELETE FROM allumages').run();
  sortie(lancee, 'ZZCACHETEXTE lancée.', 'https://exemple.test/ZZCACHEUSAGE', 'ZZCACHESUPPORT');
  const usageCache = sortie(lancee, 'ZZCACHETEXTE lancée.', null, 'ZZCACHESUPPORT');
  const usageSansLien = sortie(socle, 'Texte de Socle allumé.', null);
  const usageARetirer = sortie(socle, 'Texte de Socle allumé.', 'https://exemple.test/socle', 'journal');

  base.db
    .prepare('INSERT INTO comptes (id, identifiant, nom, role, mot_de_passe, cree_le) SELECT ?, ?, ?, ?, mot_de_passe, cree_le FROM comptes WHERE id = ?')
    .run('autre', 'autre', 'Sacha Exemple', 'assistant', 'assistant');
  creerSession(base.db, 'autre');
  const session = base.db.prepare("SELECT rowid FROM sessions WHERE compte_id = 'autre'").pluck().get() as number;
  base.db
    .prepare('INSERT INTO invitations (id, empreinte, identifiant, nom, role, creee_le, expire_le) VALUES (?, ?, ?, ?, ?, ?, ?)')
    .run('inv', empreinte('jeton-invitation'), 'invite', 'Invité Exemple', 'lecteur', maintenant, new Date(Date.now() + 86_400_000).toISOString());
  const etiquette = (nom: string) => base.db.prepare('SELECT id FROM etiquettes WHERE nom = ?').pluck().get(nom) as number;

  return {
    lancee, jamais, aConfirmer, socle, enAttente, partagee, prete, groupeUne, groupeDeux, aManier, dependantCache,
    usageCache, usageSansLien, usageARetirer, session, atelier: etiquette('atelier'), essai: etiquette('essai'),
  };
}

let resultat: unknown = null;
if (recette === 'droits-manquants') {
  resultat = creer({
    type: 'preuve',
    titre: 'Contenu d’un tiers sans droits',
    versions: version('Texte inventé.'),
    droits: { contenuDeTiers: true, titulaire: null, usagePermis: null, piece: null, finLe: null },
  });
} else if (recette === 'roles') {
  resultat = roles();
} else {
  throw new Error(`Recette inconnue : ${recette}`);
}
await base.sauvegardeur.attendre();
base.fermer();
process.stdout.write(JSON.stringify(resultat));
