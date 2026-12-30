import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import {
  activerDoubleFacteur,
  changerMonMotDePasse,
  commencerDoubleFacteur,
  monDoubleFacteur,
  retirerDoubleFacteur,
} from '@/app/(prive)/reglages/serveur/compte';
import { annulerInvitation, changerCompte, inviter, invitationsEnAttente } from '@/app/(prive)/reglages/serveur/comptes';
import { accepterInvitation, lireInvitation } from '@/app/(prive)/reglages/serveur/invitations';
import { fermerAppareil, fermerLesAutres, sessionsOuvertes } from '@/app/(prive)/reglages/serveur/appareils';
import {
  creerType,
  fusionnerEtiquettes,
  listerEtiquettes,
  modifierType,
  renommerEtiquette,
} from '@/app/(prive)/reglages/serveur/classement';
import { exporterComplet } from '@/app/(prive)/donnees/serveur/export';
import { seConnecter } from '../src/serveur/comptes';
import { creerFiche, lireFiche, listerFiches } from '../src/serveur/fiches';
import { hacher } from '../src/serveur/mots-de-passe';
import { listerTypes } from '../src/serveur/reglages';
import { creerSession, lireSession } from '../src/serveur/sessions';
import { codeTotp, depuisBase32 } from '../src/serveur/totp';
import { PROVENANCE, monde, type Monde } from './outils';

const MDP = 'un mot de passe inventé';
let m: Monde;
beforeEach(async () => {
  m = await monde();
});
afterEach(() => m.detruire());

const proprio = () => m.demande('proprietaire');
const inviteDominique = () =>
  inviter(m.base, proprio(), { identifiant: 'dominique', nom: 'Dominique Essai', role: 'assistant' });
const accepter = (jeton: string) =>
  accepterInvitation(m.base, PROVENANCE, { jeton, nouveau: MDP, confirmation: MDP });
const compte = (identifiant: string) =>
  m.base.db.prepare('SELECT id, role, actif FROM comptes WHERE identifiant = ?').get(identifiant) as
    | { id: string; role: string; actif: number }
    | undefined;

describe('réservé au propriétaire', () => {
  const actions: [string, (role: 'assistant' | 'lecteur') => unknown][] = [
    ['inviter', (r) => inviter(m.base, m.demande(r), { identifiant: 'x-exemple', nom: 'X', role: 'lecteur' })],
    ['annuler une invitation', (r) => annulerInvitation(m.base, m.demande(r), 'x')],
    ['changer un rôle', (r) => changerCompte(m.base, m.demande(r), { id: 'p', role: 'lecteur' })],
    ['couper un compte', (r) => changerCompte(m.base, m.demande(r), { id: 'p', actif: false })],
    ['voir les sessions', (r) => sessionsOuvertes(m.lecture(r))],
    ['fermer une session', (r) => fermerAppareil(m.base, m.demande(r), 1)],
    ['fermer les autres', (r) => fermerLesAutres(m.base, m.demande(r))],
    ['créer un type', (r) => creerType(m.base, m.demande(r), { nom: 'Atelier', lettres: 'ATE' })],
    ['modifier un type', (r) => modifierType(m.base, m.demande(r), { code: 'video', actif: false })],
    ['renommer une étiquette', (r) => renommerEtiquette(m.base, m.demande(r), { id: 1, nom: 'x' })],
    ['réunir des étiquettes', (r) => fusionnerEtiquettes(m.base, m.demande(r), { source: 1, cible: 2 })],
  ];
  it.each(actions)('%s', (_nom, action) => {
    for (const role of ['assistant', 'lecteur'] as const) {
      expect(() => action(role)).toThrow('pas le droit');
    }
  });
});

describe('invitations', () => {
  it('le lien sert une seule fois, et seule son empreinte est gardée', async () => {
    const jeton = inviteDominique();
    expect(JSON.stringify(m.base.db.prepare('SELECT * FROM invitations').all())).not.toContain(jeton);
    expect(JSON.stringify(m.base.db.prepare('SELECT * FROM journal').all())).not.toContain(jeton);
    expect((await accepter(jeton)).ok).toBe(true);
    expect(compte('dominique')).toMatchObject({ role: 'assistant', actif: 1 });
    expect((await accepter(jeton)).ok).toBe(false);
  });

  it('un lien annulé, périmé ou faux ne crée rien', async () => {
    const jeton = inviteDominique();
    expect(lireInvitation(m.base.db, jeton, new Date(Date.now() + 8 * 86_400_000))).toBeNull();
    annulerInvitation(m.base, proprio(), invitationsEnAttente(m.base.db)[0]!.id);
    expect((await accepter(jeton)).ok).toBe(false);
    expect((await accepter('faux')).ok).toBe(false);
    expect(compte('dominique')).toBeUndefined();
  });

  it('on n’invite pas un propriétaire, ni deux fois le même identifiant', () => {
    expect(() => inviter(m.base, proprio(), { identifiant: 'autre', nom: 'A', role: 'proprietaire' })).toThrow();
    inviteDominique();
    expect(inviteDominique).toThrow('déjà pris');
    expect(() => inviter(m.base, proprio(), { identifiant: 'camille', nom: 'C', role: 'lecteur' })).toThrow('déjà pris');
  });

  it('refuse une demande venue d’ailleurs et un mot de passe court', async () => {
    const jeton = inviteDominique();
    await expect(
      accepterInvitation(m.base, { origine: 'http://pirate.exemple.test', hote: PROVENANCE.hote }, {
        jeton,
        nouveau: MDP,
        confirmation: MDP,
      }),
    ).rejects.toThrow('ne vient pas');
    await expect(accepterInvitation(m.base, PROVENANCE, { jeton, nouveau: 'court', confirmation: 'court' })).rejects.toThrow();
    expect(compte('dominique')).toBeUndefined();
  });
});

describe('comptes et sessions', () => {
  it('jamais sans propriétaire', () => {
    expect(() => changerCompte(m.base, proprio(), { id: 'p', actif: false })).toThrow('au moins un propriétaire');
    expect(() => changerCompte(m.base, proprio(), { id: 'p', role: 'assistant' })).toThrow('au moins un propriétaire');
    expect(compte('camille')).toMatchObject({ role: 'proprietaire', actif: 1 });
  });

  it('couper un compte ferme ses sessions', () => {
    const jeton = m.demande('assistant').jeton!;
    changerCompte(m.base, proprio(), { id: compte('assistant')!.id, actif: false });
    expect(lireSession(m.base.db, jeton)).toBeNull();
  });

  it('ferme une session, ou toutes les autres', () => {
    const autre = creerSession(m.base.db, 'p');
    const liste = sessionsOuvertes(m.lecture('proprietaire'));
    expect(liste.filter((s) => s.ici)).toHaveLength(1);
    fermerAppareil(m.base, proprio(), liste.find((s) => s.identifiant === 'lecteur')!.id);
    expect(lireSession(m.base.db, m.demande('lecteur').jeton)).toBeNull();
    fermerLesAutres(m.base, proprio());
    expect(sessionsOuvertes(m.lecture('proprietaire'))).toHaveLength(1);
    expect(lireSession(m.base.db, autre)).toBeNull();
  });
});

describe('mon compte : ouvert à tous les rôles', () => {
  beforeEach(async () => {
    m.base.db.prepare('UPDATE comptes SET mot_de_passe = ?').run(await hacher(MDP));
  });

  it.each(['proprietaire', 'assistant', 'lecteur'] as const)('%s change son mot de passe', async (role) => {
    const identifiant = role === 'proprietaire' ? 'camille' : role;
    const autre = creerSession(m.base.db, compte(identifiant)!.id);
    const nouveau = 'une toute nouvelle phrase';
    await expect(
      changerMonMotDePasse(m.base, m.demande(role), { ancien: 'faux', nouveau, confirmation: nouveau }),
    ).rejects.toThrow('pas le bon');
    await changerMonMotDePasse(m.base, m.demande(role), { ancien: MDP, nouveau, confirmation: nouveau });
    expect(lireSession(m.base.db, autre)).toBeNull();
    expect(lireSession(m.base.db, m.demande(role).jeton)).not.toBeNull();
    expect((await seConnecter(m.base, PROVENANCE, { identifiant, motDePasse: nouveau })).ok).toBe(true);
  });

  it.each(['proprietaire', 'assistant', 'lecteur'] as const)('%s active puis retire le double facteur', async (role) => {
    const demande = m.demande(role);
    const { secret, cote, trace } = commencerDoubleFacteur(m.base, demande);
    expect(cote).toBeGreaterThan(20);
    expect(trace).toMatch(/^M\d+ \d+h1v1h-1z/);
    expect(() => activerDoubleFacteur(m.base, demande, '000000x')).toThrow('pas le bon');
    const codes = activerDoubleFacteur(m.base, demande, codeTotp(depuisBase32(secret), Date.now() / 1000));
    expect(codes).toHaveLength(10);
    const id = lireSession(m.base.db, demande.jeton)!.compte.id;
    expect(monDoubleFacteur(m.base.db, id)).toEqual({ actif: true, codesRestants: 10 });
    await expect(retirerDoubleFacteur(m.base, demande, 'faux')).rejects.toThrow('pas le bon');
    await retirerDoubleFacteur(m.base, demande, MDP);
    expect(monDoubleFacteur(m.base.db, id)).toEqual({ actif: false, codesRestants: 0 });
  });
});

describe('types et étiquettes', () => {
  const nouvelle = (etiquettes: string[]) =>
    m.faire('proprietaire', (e) => creerFiche(e, { type: 'video', titre: 'Fiche inventée', etiquettes })).fiche.numero;
  const etiquette = (nom: string) => listerEtiquettes(m.base.db).find((e) => e.nom === nom)!;
  const de = (numero: string) => lireFiche(m.lecture('proprietaire'), numero)!.fiche.etiquettes;

  it('ajoute un type et le masque', () => {
    creerType(m.base, proprio(), { nom: 'Étude de cas', lettres: 'etu' });
    expect(listerTypes(m.base.db).at(-1)).toEqual({ code: 'etude-de-cas', nom: 'Étude de cas', prefixe: 'ETU', actif: true });
    modifierType(m.base, proprio(), { code: 'etude-de-cas', actif: false, nom: 'Cas' });
    expect(listerTypes(m.base.db).at(-1)).toMatchObject({ nom: 'Cas', actif: false });
    expect(() => creerType(m.base, proprio(), { nom: 'Autre', lettres: 'A1' })).toThrow('2 à 6 lettres');
  });

  it('renomme : la recherche suit', () => {
    const numero = nouvelle(['atelier']);
    renommerEtiquette(m.base, proprio(), { id: etiquette('atelier').id, nom: 'Forge' });
    expect(de(numero)).toEqual(['Forge']);
    expect(listerFiches(m.lecture('proprietaire'), { recherche: 'forge' }).total).toBe(1);
    renommerEtiquette(m.base, proprio(), { id: etiquette('Forge').id, nom: 'forge' });
    expect(de(numero)).toEqual(['forge']);
  });

  it('réunit sans doublon, et refuse de renommer vers un nom pris', () => {
    const deux = nouvelle(['atelier', 'essai']);
    const une = nouvelle(['essai']);
    expect(() => renommerEtiquette(m.base, proprio(), { id: etiquette('essai').id, nom: 'ATELIER' })).toThrow('existe déjà');
    fusionnerEtiquettes(m.base, proprio(), { source: etiquette('essai').id, cible: etiquette('atelier').id });
    expect(de(deux)).toEqual(['atelier']);
    expect(de(une)).toEqual(['atelier']);
    expect(listerEtiquettes(m.base.db).map((e) => e.nom)).toEqual(['atelier']);
    // L'historique reste exportable.
    expect(() => exporterComplet(m.base, proprio())).not.toThrow();
  });
});
