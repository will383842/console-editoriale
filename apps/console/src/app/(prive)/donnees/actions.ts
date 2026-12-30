'use server';

import { redirect } from 'next/navigation';
import { base, demandeCourante, retirerJeton } from '@/serveur/next';
import { pluriel } from './dates';
import { creerCopie, exporterComplet, exporterPublic, exporterTableau, type Fichier } from './serveur/export';
import { apercuImport, importer, preparerImagesImport, IMPORT_MAX, type ApercuEcran, type ChoixImport } from './serveur/import';
import { lireFichier, lireTexte, repondre, type Reponse } from './serveur/reponse';
import {
  annulerRestauration,
  COPIE_MAX,
  preparerRestauration,
  restaurer,
  type ApercuRestauration,
} from './serveur/restauration';

const ici = async () => [await base(), await demandeCourante()] as const;

export type Voulu = 'tout' | 'public' | 'tableau';

export async function telechargement(voulu: Voulu): Promise<Reponse<Fichier>> {
  return repondre(async () => {
    const [b, demande] = await ici();
    if (voulu === 'tout') return { donnees: exporterComplet(b, demande), succes: 'Export complet téléchargé.' };
    if (voulu === 'tableau') return { donnees: exporterTableau(b, demande), succes: 'Tableau téléchargé.' };
    const { elements, site, ...fichier } = exporterPublic(b, demande);
    const fait = `Export public téléchargé : ${pluriel(elements, 'fiche')}.`;
    if (site === 'echec') {
      return { donnees: fichier, erreur: `${fait} Le fichier du site n’a pas pu être mis à jour.` };
    }
    return { donnees: fichier, succes: site === 'ecrit' ? `${fait} Le fichier du site est à jour.` : fait };
  });
}

export async function copie(formulaire: FormData): Promise<Reponse<Fichier>> {
  return repondre(async () => ({
    donnees: await creerCopie(...(await ici()), {
      phrase: lireTexte(formulaire, 'phrase'),
      confirmation: lireTexte(formulaire, 'confirmation'),
    }),
    succes: 'Copie chiffrée téléchargée. Rangez-la hors de cet ordinateur.',
  }));
}

const choix = (f: FormData): ChoixImport => ({
  typeParDefaut: lireTexte(f, 'typeParDefaut') || undefined,
  garderValidations: f.get('garderValidations') === 'oui',
  remplacer: f.getAll('remplacer').map(String),
});

export async function voirImport(formulaire: FormData): Promise<Reponse<ApercuEcran>> {
  return repondre(async () => {
    const octets = await lireFichier(formulaire, IMPORT_MAX);
    const [b, demande] = await ici();
    const images = await preparerImagesImport(b, demande, octets);
    return { donnees: apercuImport(b, demande, octets, choix(formulaire), images) };
  });
}

export async function faireImport(formulaire: FormData): Promise<Reponse> {
  return repondre(async () => {
    const octets = await lireFichier(formulaire, IMPORT_MAX);
    const [b, demande] = await ici();
    const images = await preparerImagesImport(b, demande, octets);
    const { creees, remplacees } = importer(
      b, demande, octets, choix(formulaire), lireTexte(formulaire, 'empreinte'), images,
    );
    const parties = [
      creees && pluriel(creees, 'fiche ajoutée', 'fiches ajoutées'),
      remplacees && pluriel(remplacees, 'fiche remplacée', 'fiches remplacées'),
    ].filter(Boolean);
    return { succes: `Import terminé : ${parties.join(', ')}. Rien n’est allumé.` };
  });
}

export async function voirRestauration(formulaire: FormData): Promise<Reponse<ApercuRestauration>> {
  return repondre(async () => {
    const [b, demande] = await ici();
    const sauvegarde = lireTexte(formulaire, 'sauvegarde');
    const source = sauvegarde
      ? { sauvegarde }
      : { copie: await lireFichier(formulaire, COPIE_MAX), phrase: lireTexte(formulaire, 'phrase') };
    return { donnees: await preparerRestauration(b, demande, source) };
  });
}

export async function abandonnerRestauration(jeton: string): Promise<Reponse> {
  return repondre(async () => {
    annulerRestauration(...(await ici()), jeton);
    return {};
  });
}

export async function faireRestauration(_avant: Reponse, formulaire: FormData): Promise<Reponse> {
  return repondre(async () => {
    const { eteintes } = await restaurer(...(await ici()), {
      jeton: lireTexte(formulaire, 'jeton'),
      mot: lireTexte(formulaire, 'mot'),
    });
    await retirerJeton();
    redirect(`/connexion?eteintes=${eteintes}`);
  });
}
