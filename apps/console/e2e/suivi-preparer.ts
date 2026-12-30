/** Ajoute à une base d'essai des fiches FICTIVES dans les états que les écrans de suivi montrent. */
import { ajouterJours, jourParis, type Version } from '@console/noyau';
import { ouvrirBase } from '../src/serveur/base';
import { executer } from '../src/serveur/executer';
import { creerFiche, enregistrerFiche, type NouvelleFiche } from '../src/serveur/fiches';
import { ajouterUsage } from '../src/serveur/usages';

const [dossier, jeton] = process.argv.slice(2);
if (!dossier || !jeton) throw new Error('Il manque un argument.');

const base = await ouvrirBase({ dossier });
const maintenant = new Date().toISOString();
const jour = jourParis(maintenant);
const version = (textePublic: string, validee = true): Version => ({
  numero: 1,
  textePublic,
  creeeLe: maintenant,
  creeePar: 'camille',
  valideeLe: validee ? maintenant : null,
  valideePar: validee ? 'camille' : null,
});
const droits = (finLe: string) => ({ contenuDeTiers: false, titulaire: null, usagePermis: null, piece: null, finLe });

const demande = { jeton, origine: 'http://exemple.test', hote: 'exemple.test' };
executer(base, demande, { nom: 'essai', roles: ['proprietaire'] }, (e) => {
  const creer = (titre: string, plus: Partial<NouvelleFiche> = {}, allumee = false, enLigne?: string) => {
    let lue = creerFiche(e, {
      type: 'article-de-blog', titre, niveau: 'ouvert', auteur: 'Camille Exemple',
      versions: [version(`Camille Exemple raconte : ${titre.toLowerCase()}.`)], ...plus,
    });
    if (allumee) lue = enregistrerFiche(e, { ...lue.fiche, allumee: true, allumeeLe: maintenant }, lue.revision);
    if (enLigne) {
      ajouterUsage(e, {
        fiche: lue.fiche.numero, versionNumero: 1, support: enLigne, lien: 'https://exemple.test/publication-avec-une-adresse-assez-longue-pour-le-telephone',
        texteExact: lue.fiche.versions[0]!.textePublic, sortiLe: ajouterJours(jour, -20), tiersNonMaitrise: false,
      });
    }
    return lue.fiche;
  };
  creer('Une méthode inventée pour animer un atelier', {
    titrePublic: 'Animer un atelier', lien: 'https://exemple.test/methode', publics: ['dirigeants'], supports: ['Lettre exemple'],
  }, true);
  creer('Portrait inventé', { droits: droits(ajouterJours(jour, -3)) }, true, 'Lettre exemple');
  creer('Entretien fictif repris ailleurs', {}, false, 'Journal exemple');
  creer('Annonce imaginaire à relire', { versions: [version('Un brouillon inventé.', false)], rappelLe: ajouterJours(jour, -2) });
  creer('Photo d’essai aux droits bientôt finis', { droits: droits(ajouterJours(jour, 30)), rappelLe: jour });
});
await base.sauvegardeur.attendre();
base.fermer();
