/** Protections déjà en place, mais qu'aucun essai ne gardait : les retirer laissait tout au vert. */
import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import { vuePour } from '@console/noyau';
import {
  activerTotp, creerProprietaire, preparerPremierDemarrage, preparerTotp, seConnecter,
} from '../src/serveur/comptes';
import { Interdit, SaisieInvalide } from '../src/serveur/erreurs';
import { ESSAIS_EN_TOUT, reserverEssai } from '../src/serveur/essais';
import { chargerToutesLesFiches, creerFiche, enregistrerFiche, lireFiche } from '../src/serveur/fiches';
import { hacher } from '../src/serveur/mots-de-passe';
import { ecrireReglage } from '../src/serveur/reglages';
import { semer } from '../src/serveur/semences';
import { creerSession, lireSession } from '../src/serveur/sessions';
import { codeTotp, depuisBase32 } from '../src/serveur/totp';
import { ajouterUsage } from '../src/serveur/usages';
import { monde, PROVENANCE, TOUS, type Monde } from './outils';

const MOT = 'un mot de passe fictif';
let m: Monde;
beforeEach(async () => {
  m = await monde();
});
afterEach(() => m.detruire());

const donnerMotDePasse = async (mot = MOT) => {
  const empreinte = await hacher(mot);
  m.base.db.prepare("UPDATE comptes SET mot_de_passe = ? WHERE id = 'p'").run(empreinte);
};
const entrer = (code?: string, quand?: Date) =>
  seConnecter(m.base, PROVENANCE, { identifiant: 'camille', motDePasse: MOT, code }, quand);

describe('connexion', () => {
  it('refuse un compte coupé, même avec le bon mot de passe', async () => {
    await donnerMotDePasse();
    expect((await entrer()).ok).toBe(true);
    m.base.db.prepare("UPDATE comptes SET actif = 0 WHERE id = 'p'").run();
    expect((await entrer()).ok).toBe(false);
    // Une session restée en base ne sert plus à rien.
    expect(lireSession(m.base.db, creerSession(m.base.db, 'p'))).toBeNull();
  });

  it('refuse un mot de passe changé pendant la vérification', async () => {
    await donnerMotDePasse();
    const enCours = entrer();
    m.base.db.prepare("UPDATE comptes SET mot_de_passe = 'autre' WHERE id = 'p'").run();
    expect((await enCours).ok).toBe(false);
  });

  it('n’accepte un code qu’une fois, même en parallèle, et ferme les autres sessions à l’activation', async () => {
    await donnerMotDePasse();
    const autre = creerSession(m.base.db, 'p');
    const { secret } = m.faire('proprietaire', preparerTotp);
    m.faire('proprietaire', (e) => activerTotp(e, codeTotp(depuisBase32(secret), Date.now() / 1000)));
    expect(lireSession(m.base.db, autre)).toBeNull();
    expect(lireSession(m.base.db, m.demande('proprietaire').jeton)).not.toBeNull();
    const quand = new Date(Date.now() + 120_000);
    const code = codeTotp(depuisBase32(secret), quand.getTime() / 1000);
    const deux = await Promise.all([entrer(code, quand), entrer(code, quand)]);
    expect(deux.filter((r) => r.ok)).toHaveLength(1);
    expect((await entrer(code, quand)).ok).toBe(false);
  });

  it('limite aussi le nombre total d’essais, tous identifiants confondus', () => {
    const quand = new Date();
    for (let i = 0; i < ESSAIS_EN_TOUT; i++) expect(reserverEssai(m.base.db, `compte:${i}`, quand)).toBe(true);
    expect(reserverEssai(m.base.db, 'compte:neuf', quand)).toBe(false);
  });
});

describe('premier démarrage', () => {
  const saisie = { nom: 'Camille Exemple', motDePasse: MOT };
  beforeEach(() => m.base.db.exec('PRAGMA foreign_keys = OFF; DELETE FROM sessions; DELETE FROM comptes; PRAGMA foreign_keys = ON;'));

  it('ne crée qu’un propriétaire quand deux demandes arrivent ensemble', async () => {
    const code = preparerPremierDemarrage(m.base.db)!;
    const issues = await Promise.allSettled(
      ['un-exemple', 'deux-exemple'].map((identifiant) => creerProprietaire(m.base, PROVENANCE, { ...saisie, identifiant, code })));
    expect(issues.filter((r) => r.status === 'fulfilled' && r.value.ok)).toHaveLength(1);
    expect(m.base.db.prepare('SELECT count(*) AS n FROM comptes').get()).toEqual({ n: 1 });
  });

  it('bloque les essais de code après cinq erreurs', async () => {
    const code = preparerPremierDemarrage(m.base.db)!;
    const essayer = (c: string) => creerProprietaire(m.base, PROVENANCE, { ...saisie, identifiant: 'camille', code: c });
    for (let i = 0; i < 5; i++) expect((await essayer('FAUX')).ok).toBe(false);
    expect(await essayer(code)).toMatchObject({ ok: false, message: expect.stringContaining('Trop') });
  });
});

describe('rôles', () => {
  it('la visibilité en SQL dit la même chose que le noyau', () => {
    semer(m.base, 48);
    const toutes = chargerToutesLesFiches(m.base.db);
    for (const role of TOUS) {
      const lecture = m.lecture(role);
      for (const f of toutes) expect(lireFiche(lecture, f.numero)?.fiche ?? null).toEqual(vuePour(f, role, toutes));
    }
  });

  it('le lecteur n’ajoute pas d’usage', () => {
    semer(m.base, 8);
    const usage = {
      fiche: 'VID-0001', versionNumero: 1, support: 'site', lien: null, texteExact: 'Texte fictif',
      sortiLe: '2027-01-05', tiersNonMaitrise: false,
    };
    expect(() => m.faire('lecteur', (e) => ajouterUsage(e, usage))).toThrow(Interdit);
  });

  it('l’assistant ne touche ni aux accords, ni aux droits, ni aux réponses d’une fiche allumée', () => {
    const { fiche, revision } = m.faire('proprietaire', (e) => {
      const lue = creerFiche(e, { type: 'video', titre: 'Atelier fictif', partageeAvecAssistant: true });
      return enregistrerFiche(e, { ...lue.fiche, allumee: true, allumeeLe: e.maintenant }, lue.revision);
    });
    const autre = m.faire('proprietaire', (e) => creerFiche(e, { type: 'video', titre: 'Réponse' })).fiche.numero;
    const enregistrer = (changement: object) => () =>
      m.faire('assistant', (e) => enregistrerFiche(e, { ...fiche, ...changement }, revision));
    expect(enregistrer({ personnes: [{ nom: 'Camille Exemple', accordEcrit: true, piece: null }] })).toThrow(Interdit);
    expect(enregistrer({ droits: { ...fiche.droits, finLe: '2099-01-01' } })).toThrow(Interdit);
    expect(enregistrer({ reponsesRequises: [autre] })).toThrow(Interdit);
    expect(enregistrer({ resume: 'Résumé de réserve' })).not.toThrow();
  });

  it('l’assistant ne devine pas une fiche cachée par les réponses requises', () => {
    const [lue, cachee] = m.faire('proprietaire', (e) => [
      creerFiche(e, { type: 'video', titre: 'Partagée', partageeAvecAssistant: true }),
      creerFiche(e, { type: 'video', titre: 'Cachée', niveau: 'jamais' }).fiche.numero,
    ] as const);
    const viser = (n: string) => () =>
      m.faire('assistant', (e) => enregistrerFiche(e, { ...lue.fiche, reponsesRequises: [n] }, lue.revision));
    expect(viser(cachee)).toThrow(SaisieInvalide);
    expect(viser(cachee)).toThrow(`La fiche ${cachee} est introuvable.`);
    expect(viser('ZZZ-9999')).toThrow('La fiche ZZZ-9999 est introuvable.');
  });

  it('seul le propriétaire écrit un réglage', () => {
    expect(() => m.faire('assistant', (e) => ecrireReglage(e, 'site.nom', 'x'))).toThrow(Interdit);
  });
});
