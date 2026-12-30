'use server';

/** Tous les gestes sur les fiches. Chacun passe par `executerAction` et appelle le noyau. */
import { randomUUID } from 'node:crypto';
import { LIMITES } from '@console/donnees';
import {
  NIVEAUX, allumer, allumerGroupe, archiver, blocagesAllumage, changerNiveau, confirmerPlusTard, desarchiver,
  eteindre, revenirA, validerVersion, type Fiche, type Resultat,
} from '@console/noyau';
import { revalidatePath } from 'next/cache';
import { redirect } from 'next/navigation';
import { z } from 'zod';
import type { Ecriture } from '@/serveur/contexte';
import { Conflit, ErreurConsole, Introuvable, Refus, SaisieInvalide } from '@/serveur/erreurs';
import { creerFiche, enregistrerFiche, lireFiche, type FicheLue, type NouvelleFiche } from '@/serveur/fiches';
import { enregistrerImage, type ImageTraitee } from '@/serveur/images';
import { base, demandeCourante, executerAction } from '@/serveur/next';
import { EQUIPE, PROPRIETAIRE } from '@/serveur/roles';
import { IMAGE_LOURDE, traiterImage } from '@/serveur/traitement-images';
import * as schemas from '@/serveur/validation';
import { valider } from '@/serveur/validation';
import { exiger as exigerAcces } from '../donnees/serveur/acces';
import { changeLePublic, contexte } from './regles';
import {
  RUBRIQUES, appliquer, lireFormulaire, rubriquesChangees, versSaisie, type Rubrique, type Saisie,
} from './saisie';
import { PHRASE_REMPLACEMENT } from './textes';

export interface EtatGeste {
  message?: string;
}
export interface EtatFiche extends EtatGeste {
  champs?: Record<string, string>;
  /** Un autre a enregistré entre-temps : ce qu'il a changé, et la révision à jour. */
  conflit?: { revision: number; autres: string[]; communs: string[] };
  /** La fiche est allumée : il faut confirmer avant de publier. */
  confirmer?: boolean;
  /** Ce qui avait été saisi : sans JavaScript, la page revient avec. */
  valeurs?: Saisie;
  /** Sans JavaScript aussi : ce qui était affiché avant la saisie, et sa révision. */
  depart?: { avant: string; revision: number };
}

/**
 * L'image reçue, contrôlée et réencodée AVANT la transaction. `null` : aucune image envoyée.
 * La session et le rôle sont vérifiés d'abord : personne d'autre ne fait travailler le serveur.
 */
async function imageRecue(donnees: FormData): Promise<ImageTraitee | null> {
  // Deux champs : le choix d'un fichier, et l'appareil photo du téléphone.
  // Un champ laissé vide arrive quand même : sans nom, ou nommé « blob » par le navigateur.
  const fichier = [donnees.get('fichierImage'), donnees.get('photoImage')].find(
    (f): f is File => f instanceof Blob && (f.size > 0 || !['', 'blob', 'undefined'].includes(f.name)),
  );
  if (!fichier) return null;
  exigerAcces(await base(), await demandeCourante(), EQUIPE);
  if (fichier.size > LIMITES.image) throw new SaisieInvalide(IMAGE_LOURDE, { image: IMAGE_LOURDE });
  return traiterImage(new Uint8Array(await fichier.arrayBuffer()));
}

const revision = z.coerce.number().int().positive();
const cible = z.object({ numero: schemas.numero, revision });
const champs = (d: FormData) => Object.fromEntries(d);

/** La fiche telle que la personne la voit, à la révision qu'elle a affichée. */
function lire(e: Ecriture, numero: string, attendue?: number): FicheLue {
  const lue = lireFiche(e, numero);
  if (!lue) throw new Introuvable('Cette fiche est introuvable.');
  if (attendue !== undefined && lue.revision !== attendue) throw new Conflit();
  return lue;
}

function exiger<T>(r: Resultat<T>): T {
  if (!r.ok) throw new Refus(r.blocages);
  return r.valeur;
}

function refuserArchivee(f: Fiche): void {
  if (f.archiveeLe !== null) throw new SaisieInvalide('Cette fiche est archivée.');
}

/** Exécute, et rend le message à montrer si c'est refusé. */
async function tenter(action: () => Promise<unknown>): Promise<EtatGeste | null> {
  try {
    await action();
    return null;
  } catch (erreur) {
    if (!(erreur instanceof ErreurConsole)) throw erreur;
    return { message: erreur.message };
  }
}

function retour(numero: string, fait: string): never {
  revalidatePath(`/fiches/${numero}`);
  redirect(`/fiches/${encodeURIComponent(numero)}?fait=${fait}`);
}

/** Contenu de tiers : le noyau dit s'il manque les droits. */
function exigerDroits(e: Ecriture, f: Fiche): void {
  const manque = blocagesAllumage(f, {
    role: e.session.compte.role, maintenant: e.maintenant, fiches: [f], dernierAllumage: null,
  }).find((b) => b.code === 'droits_manquants');
  if (manque) {
    throw new SaisieInvalide(manque.message, {
      titulaire: 'Obligatoire pour un contenu de tiers.',
      usagePermis: 'Obligatoire pour un contenu de tiers.',
    });
  }
}

const enErreur = (erreur: unknown): EtatFiche => {
  if (!(erreur instanceof ErreurConsole)) throw erreur;
  if (!(erreur instanceof SaisieInvalide)) return { message: erreur.message };
  // « droits.finLe » désigne la case « finLe » ; « versions.0.textePublic » la case « texte ».
  const champs = Object.fromEntries(
    Object.entries(erreur.champs).map(([chemin, message]) => {
      const morceaux = chemin.split('.');
      const cle = morceaux[0] === 'droits' ? morceaux[1]! : morceaux[0] === 'versions' ? 'texte' : morceaux[0]!;
      return [cle, message];
    }),
  );
  return { message: erreur.message, champs };
};

export async function ajouterFiche(_avant: EtatFiche, donnees: FormData): Promise<EtatFiche> {
  const saisie = lireFormulaire(donnees);
  let numero: string;
  try {
    const image = await imageRecue(donnees);
    numero = await executerAction({ nom: 'fiche.creer', roles: EQUIPE }, (e) => {
      const vide: Fiche = {
        numero: 'A-PRENDRE', type: '', titre: '', titrePublic: null, resume: '', source: null, auteur: null,
        dateEvenement: null, lien: null,
        droits: { contenuDeTiers: false, titulaire: null, usagePermis: null, piece: null, finLe: null },
        personnes: [], publics: [], etiquettes: [], niveau: 'eteint', allumee: false, allumeeLe: null,
        eteinteLe: null, premiereConfirmationLe: null, dependances: [], reponsesRequises: [], signal: null,
        risque: null, supports: [], rappelLe: null, partageeAvecAssistant: false, archiveeLe: null, versions: [],
      };
      const f = appliquer(
        vide, saisie, versSaisie(vide), e.session.compte.identifiant, e.maintenant,
        image ? enregistrerImage(e, image) : undefined,
      );
      const nouvelle: Partial<Fiche> = { ...f };
      // Le numéro est donné par la base, et une fiche naît éteinte.
      for (const cle of ['numero', 'allumee', 'allumeeLe', 'eteinteLe'] as const) delete nouvelle[cle];
      const lue = creerFiche(e, nouvelle as NouvelleFiche);
      exigerDroits(e, lue.fiche);
      return lue.fiche.numero;
    });
  } catch (erreur) {
    return { ...enErreur(erreur), valeurs: saisie };
  }
  return retour(numero, 'ajoutee');
}

export async function modifierFiche(_avant: EtatFiche, donnees: FormData): Promise<EtatFiche> {
  const saisie = lireFormulaire(donnees);
  let numero = '';
  let suite: EtatFiche | null = null;
  // Rempli seulement pour une fiche que la personne voit : sinon la réponse reste la même qu'absente.
  let depart: EtatFiche['depart'];
  try {
    const demande = valider(cible, champs(donnees));
    numero = demande.numero;
    const avant = valider(
      z.partialRecord(z.enum(Object.keys(RUBRIQUES) as [Rubrique, ...Rubrique[]]), z.string()),
      JSON.parse(String(donnees.get('avant') ?? '{}')),
    ) as Saisie;
    const confirme = donnees.get('confirme') === 'oui';
    const image = await imageRecue(donnees);
    const retirer = !image && donnees.get('retirerImage') === 'oui';
    await executerAction({ nom: 'fiche.modifier', roles: EQUIPE }, (e) => {
      const lue = lire(e, numero);
      depart = { avant: String(donnees.get('avant') ?? '{}'), revision: demande.revision };
      refuserArchivee(lue.fiche);
      if (lue.revision !== demande.revision) {
        const actuel = versSaisie(lue.fiche);
        const autres = rubriquesChangees(actuel, avant);
        const miennes: Rubrique[] = [...rubriquesChangees(saisie, avant), ...(image || retirer ? ['image' as const] : [])];
        suite = {
          message: 'La fiche a changé depuis que vous l’avez ouverte. Rien n’a été enregistré. Votre saisie est toujours là.',
          conflit: {
            revision: lue.revision,
            autres: autres.map((c) => RUBRIQUES[c]),
            communs: miennes.filter((c) => autres.includes(c)).map((c) => RUBRIQUES[c]),
          },
        };
        throw new Conflit();
      }
      const f = appliquer(
        lue.fiche, saisie, avant, e.session.compte.identifiant, e.maintenant,
        image ? enregistrerImage(e, image) : retirer ? null : undefined,
      );
      exigerDroits(e, f);
      // L'assistant ne peut rien changer de public : l'enregistrement le refuse lui-même.
      if (e.session.compte.role === 'proprietaire' && lue.fiche.allumee && !confirme) {
        const ctx = contexte(e.db, 'proprietaire', e.maintenant);
        if (changeLePublic(lue.fiche, f, ctx.fiches, e.maintenant)) {
          suite = { message: PHRASE_REMPLACEMENT, confirmer: true };
          throw new Refus([]);
        }
      }
      enregistrerFiche(e, f, demande.revision);
    });
  } catch (erreur) {
    return { ...(suite ?? enErreur(erreur)), valeurs: saisie, depart };
  }
  return retour(numero, 'modifiee');
}

export async function validerMots(_avant: EtatGeste, donnees: FormData): Promise<EtatGeste> {
  let numero = '';
  const echec = await tenter(async () => {
    const s = valider(cible.extend({ version: revision, confirme: z.string().optional() }), champs(donnees));
    numero = s.numero;
    await executerAction({ nom: 'fiche.valider', roles: PROPRIETAIRE }, (e) => {
      const lue = lire(e, numero, s.revision);
      if (lue.fiche.allumee && s.confirme !== 'oui') throw new SaisieInvalide(PHRASE_REMPLACEMENT);
      const { role, identifiant } = e.session.compte;
      enregistrerFiche(e, exiger(validerVersion(lue.fiche, s.version, role, identifiant, e.maintenant)), s.revision);
    });
  });
  return echec ?? retour(numero, 'validee');
}

export async function allumerFiche(_avant: EtatGeste, donnees: FormData): Promise<EtatGeste> {
  let numero = '';
  const echec = await tenter(async () => {
    const s = valider(cible, champs(donnees));
    numero = s.numero;
    await executerAction({ nom: 'fiche.allumer', roles: PROPRIETAIRE }, (e) => {
      const lue = lire(e, numero, s.revision);
      const ctx = contexte(e.db, e.session.compte.role, e.maintenant);
      enregistrerFiche(e, exiger(allumer(lue.fiche, ctx)), s.revision);
    });
  });
  return echec ?? retour(numero, 'allumee');
}

export async function confirmerUnePremiereFois(_avant: EtatGeste, donnees: FormData): Promise<EtatGeste> {
  let numero = '';
  const echec = await tenter(async () => {
    const s = valider(cible, champs(donnees));
    numero = s.numero;
    await executerAction({ nom: 'fiche.premiere_confirmation', roles: PROPRIETAIRE }, (e) => {
      const lue = lire(e, numero, s.revision);
      const ctx = contexte(e.db, e.session.compte.role, e.maintenant);
      enregistrerFiche(e, exiger(confirmerPlusTard(lue.fiche, ctx)), s.revision);
    });
  });
  return echec ?? retour(numero, 'confirmee');
}

/** Éteindre passe toujours, même si la fiche a changé depuis l'affichage. */
export async function eteindreFiche(_avant: EtatGeste, donnees: FormData): Promise<EtatGeste> {
  let numero = '';
  const echec = await tenter(async () => {
    numero = valider(z.object({ numero: schemas.numero }), champs(donnees)).numero;
    await executerAction({ nom: 'fiche.eteindre', roles: PROPRIETAIRE }, (e) => {
      const lue = lire(e, numero);
      const { role } = e.session.compte;
      enregistrerFiche(e, exiger(eteindre(lue.fiche, { role, maintenant: e.maintenant })), lue.revision);
    });
  });
  return echec ?? retour(numero, 'eteinte');
}

export async function changerLeNiveau(_avant: EtatGeste, donnees: FormData): Promise<EtatGeste> {
  let numero = '';
  const echec = await tenter(async () => {
    const s = valider(cible.extend({ niveau: z.enum(NIVEAUX) }), champs(donnees));
    numero = s.numero;
    await executerAction({ nom: 'fiche.niveau', roles: PROPRIETAIRE }, (e) => {
      const lue = lire(e, numero, s.revision);
      enregistrerFiche(e, exiger(changerNiveau(lue.fiche, s.niveau, e.session.compte.role)), s.revision);
    });
  });
  return echec ?? retour(numero, 'niveau');
}

/** Un simple rappel : rien ne s'allume le jour venu. Une date vide l'enlève. */
export async function programmerRappel(_avant: EtatGeste, donnees: FormData): Promise<EtatGeste> {
  let numero = '';
  const echec = await tenter(async () => {
    const s = valider(cible.extend({ rappelLe: z.union([schemas.jour, z.literal('')]) }), champs(donnees));
    numero = s.numero;
    await executerAction({ nom: 'fiche.rappel', roles: EQUIPE }, (e) => {
      const lue = lire(e, numero, s.revision);
      refuserArchivee(lue.fiche);
      enregistrerFiche(e, { ...lue.fiche, rappelLe: s.rappelLe || null }, s.revision);
    });
  });
  return echec ?? retour(numero, 'rappel');
}

export async function reprendreVersion(_avant: EtatGeste, donnees: FormData): Promise<EtatGeste> {
  let numero = '';
  const echec = await tenter(async () => {
    const s = valider(cible.extend({ version: revision }), champs(donnees));
    numero = s.numero;
    await executerAction({ nom: 'fiche.revenir', roles: EQUIPE }, (e) => {
      const lue = lire(e, numero, s.revision);
      const r = revenirA(lue.fiche, s.version, e.session.compte.identifiant, e.maintenant);
      enregistrerFiche(e, exiger(r), s.revision);
    });
  });
  return echec ?? retour(numero, 'reprise');
}

export async function archiverFiche(_avant: EtatGeste, donnees: FormData): Promise<EtatGeste> {
  let numero = '';
  const echec = await tenter(async () => {
    const s = valider(cible, champs(donnees));
    numero = s.numero;
    await executerAction({ nom: 'fiche.archiver', roles: PROPRIETAIRE }, (e) => {
      const lue = lire(e, numero, s.revision);
      const { role } = e.session.compte;
      enregistrerFiche(e, exiger(archiver(lue.fiche, { role, maintenant: e.maintenant })), s.revision);
    });
  });
  return echec ?? retour(numero, 'archivee');
}

/** Le retour dans les listes. La fiche reste éteinte, et rien d'elle ne sort. */
export async function desarchiverFiche(_avant: EtatGeste, donnees: FormData): Promise<EtatGeste> {
  let numero = '';
  const echec = await tenter(async () => {
    const s = valider(cible, champs(donnees));
    numero = s.numero;
    await executerAction({ nom: 'fiche.desarchiver', roles: PROPRIETAIRE }, (e) => {
      const lue = lire(e, numero, s.revision);
      enregistrerFiche(e, exiger(desarchiver(lue.fiche, { role: e.session.compte.role })), s.revision);
    });
  });
  return echec ?? retour(numero, 'desarchivee');
}

export async function partagerFiche(_avant: EtatGeste, donnees: FormData): Promise<EtatGeste> {
  let numero = '';
  const echec = await tenter(async () => {
    const s = valider(cible.extend({ partager: z.enum(['oui', 'non']) }), champs(donnees));
    numero = s.numero;
    await executerAction({ nom: 'fiche.partager', roles: PROPRIETAIRE }, (e) => {
      const lue = lire(e, numero, s.revision);
      enregistrerFiche(e, { ...lue.fiche, partageeAvecAssistant: s.partager === 'oui' }, s.revision);
    });
  });
  return echec ?? retour(numero, 'partage');
}

/** Lancement groupé : tout ou rien, dans une seule transaction. */
export async function lancerGroupe(_avant: EtatGeste, donnees: FormData): Promise<EtatGeste> {
  let nombre = 0;
  const echec = await tenter(async () => {
    // Chaque valeur est « numéro:révision », telle qu'affichée.
    const choix = valider(
      z.array(z.string().regex(/^[^:]+:\d+$/)).min(1, 'Choisissez au moins une fiche.').max(100),
      donnees.getAll('fiche'),
    ).map((c) => {
      const [numero, rev] = c.split(':');
      return valider(cible, { numero, revision: rev });
    });
    await executerAction({ nom: 'fiche.lancer', roles: PROPRIETAIRE }, (e) => {
      const lues = choix.map((c) => lire(e, c.numero, c.revision));
      const ctx = contexte(e.db, e.session.compte.role, e.maintenant);
      const allumees = exiger(allumerGroupe(lues.map((l) => l.fiche), ctx));
      const groupe = randomUUID();
      for (const f of allumees) {
        const lue = lues.find((l) => l.fiche.numero === f.numero)!;
        enregistrerFiche(e, f, lue.revision, { groupe });
        e.noter(f.numero, { geste: 'lancement', groupe });
      }
      nombre = allumees.length;
    });
  });
  if (echec) return echec;
  revalidatePath('/bibliotheque');
  redirect(`/bibliotheque?lancees=${nombre}`);
}

