import type { Niveau, Version } from '@console/noyau';
import type { Base } from './base';
import type { Ecriture } from './contexte';
import { ErreurConsole } from './erreurs';
import { creerFiche, enregistrerFiche, type NouvelleFiche } from './fiches';
import { ecrireJournal } from './journal';
import { listerTypes } from './reglages';
import { ajouterUsage } from './usages';

const NIVEAUX: Niveau[] = ['ouvert', 'eteint', 'eteint', 'ouvert', 'plus_tard', 'eteint', 'jamais', 'ouvert'];
const SUJETS = ['Atelier fictif', 'Rencontre inventée', 'Été à l’atelier', 'Méthode d’exemple', 'Chiffre imaginaire'];

/**
 * Remplit une base vide de données inventées, à l'état libre : aucune règle
 * d'allumage n'est jouée ici. Tout est écrit dans une seule transaction.
 */
export function semer(base: Base, nombre: number): void {
  base.db
    .transaction(() => {
      if (base.db.prepare('SELECT 1 FROM fiches LIMIT 1').get()) {
        throw new ErreurConsole('Refusé : la base contient déjà des fiches.');
      }
      const maintenant = new Date().toISOString();
      const e: Ecriture = {
        base,
        db: base.db,
        maintenant,
        session: { empreinte: '', compte: { id: 'semer', identifiant: 'semer', nom: 'Camille Exemple', role: 'proprietaire' } },
        noter: () => {},
      };
      const types = listerTypes(base.db);
      const numeros: string[] = [];
      for (let i = 0; i < nombre; i++) {
        const niveau = NIVEAUX[i % NIVEAUX.length]!;
        const sujet = SUJETS[i % SUJETS.length]!;
        // Une fiche sur trois est validée, une sur trois attend, une sur trois n'a pas de texte.
        const validee = i % 3 === 0;
        const versions: Version[] =
          i % 3 === 2
            ? []
            : [
                {
                  numero: 1,
                  textePublic: `Camille Exemple présente : ${sujet.toLowerCase()} (${i + 1}).`,
                  creeeLe: maintenant,
                  creeePar: 'semer',
                  valideeLe: validee ? maintenant : null,
                  valideePar: validee ? 'semer' : null,
                },
              ];
        const saisie: NouvelleFiche = {
          type: types[i % types.length]!.code,
          titre: `${sujet} ${i + 1}`,
          titrePublic: validee ? `${sujet} ${i + 1}` : null,
          resume: 'Fiche inventée pour les essais.',
          auteur: 'Camille Exemple',
          dateEvenement: `2026-${String((i % 12) + 1).padStart(2, '0')}-15`,
          lien: i % 4 === 0 ? `https://exemple.test/contenu-${i + 1}` : null,
          niveau,
          versions,
          publics: [(['medias', 'dirigeants', 'grand_public'] as const)[i % 3]!],
          etiquettes: i % 2 === 0 ? ['atelier'] : ['exemple', 'essai'],
          supports: ['site'],
          dependances: i === 3 ? [numeros[1]!] : [],
          partageeAvecAssistant: i === 6,
          risque: niveau === 'jamais' ? 'Risque inventé.' : null,
        };
        const lue = creerFiche(e, saisie);
        numeros.push(lue.fiche.numero);
        if (i === 0) {
          enregistrerFiche(e, { ...lue.fiche, allumee: true, allumeeLe: maintenant }, lue.revision);
          ajouterUsage(e, {
            fiche: lue.fiche.numero,
            versionNumero: 1,
            support: 'site',
            lien: 'https://exemple.test/page',
            texteExact: versions[0]!.textePublic,
            sortiLe: maintenant.slice(0, 10),
            tiersNonMaitrise: false,
          });
        }
      }
      ecrireJournal(base.db, { le: maintenant, compteId: null, auteur: 'semer', action: 'essai.semer', details: { nombre } });
    })
    .immediate();
}
