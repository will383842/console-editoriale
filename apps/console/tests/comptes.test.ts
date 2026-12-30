import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import { ouvrirBase } from '../src/serveur/base';
import {
  activerTotp,
  changerMotDePasse,
  creerCompte,
  creerProprietaire,
  modifierCompte,
  preparerPremierDemarrage,
  preparerTotp,
  seConnecter,
  seDeconnecter,
} from '../src/serveur/comptes';
import { Interdit, NonConnecte, OrigineRefusee, SaisieInvalide } from '../src/serveur/erreurs';
import { executer } from '../src/serveur/executer';
import { hacher, verifierMotDePasse } from '../src/serveur/mots-de-passe';
import { origineAutorisee } from '../src/serveur/origine';
import { creerSession, DUREE_MS, INACTIVITE_MS, lireSession } from '../src/serveur/sessions';
import { base32, codeTotp, depuisBase32, verifierTotp } from '../src/serveur/totp';
import { monde, PROVENANCE, TOUS, type Monde } from './outils';

const MOT = 'un mot de passe fictif';

describe('TOTP (vecteurs de la RFC 6238, annexe B)', () => {
  const graine = (n: number) => Buffer.from('1234567890'.repeat(7).slice(0, n));
  const vecteurs: [number, string, string, string][] = [
    [59, '94287082', '46119246', '90693936'],
    [1111111109, '07081804', '68084774', '25091201'],
    [1111111111, '14050471', '67062674', '99943326'],
    [1234567890, '89005924', '91819424', '93441116'],
    [2000000000, '69279037', '90698825', '38618901'],
    [20000000000, '65353130', '77737706', '47863826'],
  ];
  it.each(vecteurs)('à %i secondes', (t, sha1, sha256, sha512) => {
    expect(codeTotp(graine(20), t, { chiffres: 8 })).toBe(sha1);
    expect(codeTotp(graine(32), t, { chiffres: 8, algo: 'sha256' })).toBe(sha256);
    expect(codeTotp(graine(64), t, { chiffres: 8, algo: 'sha512' })).toBe(sha512);
  });

  it('accepte un pas d’écart, jamais deux fois le même code', () => {
    const secret = base32(graine(20));
    expect(depuisBase32(secret)).toEqual(graine(20));
    const code = codeTotp(graine(20), 1000);
    expect(verifierTotp(secret, code, 1030, 0)).toBe(33);
    expect(verifierTotp(secret, code, 1000, 33)).toBeNull();
    expect(verifierTotp(secret, code, 1090, 0)).toBeNull();
    expect(verifierTotp(secret, 'abc', 1000, 0)).toBeNull();
  });
});

describe('mot de passe et origine', () => {
  it('hache avec un sel différent à chaque fois', async () => {
    const [a, b] = await Promise.all([hacher(MOT), hacher(MOT)]);
    expect(a).not.toBe(b);
    expect(a).not.toContain(MOT);
    expect(await verifierMotDePasse(MOT, a)).toBe(true);
    expect(await verifierMotDePasse(`${MOT}!`, a)).toBe(false);
  });

  it('refuse une écriture venue d’ailleurs', () => {
    expect(origineAutorisee(PROVENANCE, undefined)).toBe(true);
    for (const origine of [null, 'null', 'http://autre.exemple.test', 'file://console.exemple.test']) {
      expect(origineAutorisee({ origine, hote: PROVENANCE.hote }, undefined)).toBe(false);
    }
    expect(origineAutorisee(PROVENANCE, 'https://console.exemple.test')).toBe(false);
  });
});

describe('sessions et executer', () => {
  let m: Monde;
  beforeEach(async () => {
    m = await monde();
  });
  afterEach(() => m.detruire());

  it('ne gardent que l’empreinte du jeton', () => {
    const jeton = m.demande('proprietaire').jeton!;
    const stocke = JSON.stringify(m.base.db.prepare('SELECT * FROM sessions').all());
    expect(stocke).not.toContain(jeton);
  });

  it('expirent après la durée totale ou l’inactivité', () => {
    const t0 = new Date('2027-01-01T00:00:00Z');
    const apres = (ms: number) => new Date(t0.getTime() + ms);
    const inactive = creerSession(m.base.db, 'p', t0);
    expect(lireSession(m.base.db, inactive, apres(INACTIVITE_MS - 1000))).not.toBeNull();
    const oubliee = creerSession(m.base.db, 'p', t0);
    expect(lireSession(m.base.db, oubliee, apres(INACTIVITE_MS))).toBeNull();
    const active = creerSession(m.base.db, 'p', t0);
    for (let ms = 0; ms < DUREE_MS; ms += INACTIVITE_MS / 2) {
      expect(lireSession(m.base.db, active, apres(ms))).not.toBeNull();
    }
    expect(lireSession(m.base.db, active, apres(DUREE_MS))).toBeNull();
    expect(lireSession(m.base.db, 'jeton inventé')).toBeNull();
  });

  it('executer refuse sans session, hors rôle ou hors origine, sans rien écrire', () => {
    const avant = m.base.db.prepare('SELECT count(*) AS n FROM journal').get();
    const action = { nom: 'essai', roles: ['proprietaire'] as const };
    let appels = 0;
    const essai = (demande: Parameters<typeof executer>[1]) => () => executer(m.base, demande, action, () => appels++);
    expect(essai({ ...m.demande('proprietaire'), jeton: null })).toThrow(NonConnecte);
    expect(essai(m.demande('assistant'))).toThrow(Interdit);
    expect(essai({ ...m.demande('proprietaire'), origine: 'http://autre.exemple.test' })).toThrow(OrigineRefusee);
    expect(appels).toBe(0);
    expect(m.base.db.prepare('SELECT count(*) AS n FROM journal').get()).toEqual(avant);
    expect(() => executer(m.base, m.demande('proprietaire'), { nom: 'x', roles: TOUS }, async () => 1)).toThrow('synchrone');
  });

  it('garde toujours un propriétaire actif et réserve les comptes au propriétaire', () => {
    expect(() => m.faire('proprietaire', (e) => modifierCompte(e, 'p', { actif: false }))).toThrow(Interdit);
    expect(() => m.faire('proprietaire', (e) => modifierCompte(e, 'p', { role: 'lecteur' }))).toThrow(Interdit);
    expect(() =>
      m.faire('assistant', (e) => creerCompte(e, { identifiant: 'intrus', nom: 'x', role: 'proprietaire', empreinteMotDePasse: 'x' })),
    ).toThrow(Interdit);
    const id = m.lecture('assistant').session.compte.id;
    const demande = m.demande('assistant');
    m.faire('proprietaire', (e) => modifierCompte(e, id, { actif: false }));
    expect(lireSession(m.base.db, demande.jeton)).toBeNull();
  });
});

describe('premier démarrage et connexion', () => {
  let m: Monde;
  beforeEach(async () => {
    m = await monde();
    // On repart d'une base sans compte.
    const dossier = `${m.base.dossier}/neuve`;
    await m.base.sauvegardeur.attendre();
    m.base.fermer();
    m.base = await ouvrirBase({ dossier });
  });
  afterEach(async () => {
    await m.base.sauvegardeur.attendre();
    m.base.fermer();
  });

  const saisie = { identifiant: 'camille', nom: 'Camille Exemple', motDePasse: MOT };
  async function proprietaire() {
    const code = preparerPremierDemarrage(m.base.db)!;
    const entree = await creerProprietaire(m.base, PROVENANCE, { ...saisie, code: code.toLowerCase() });
    if (!entree.ok) throw new Error(entree.message);
    return entree.jeton;
  }

  it('exige le code du terminal, une seule fois', async () => {
    const code = preparerPremierDemarrage(m.base.db)!;
    expect((await creerProprietaire(m.base, PROVENANCE, { ...saisie, code: 'FAUX' })).ok).toBe(false);
    await expect(creerProprietaire(m.base, PROVENANCE, { ...saisie, code, motDePasse: 'court' })).rejects.toThrow(SaisieInvalide);
    expect((await creerProprietaire(m.base, PROVENANCE, { ...saisie, code })).ok).toBe(true);
    expect((await creerProprietaire(m.base, PROVENANCE, { ...saisie, identifiant: 'second', code })).ok).toBe(false);
    expect(preparerPremierDemarrage(m.base.db)).toBeNull();
  });

  it('connecte, déconnecte et limite les essais, même en parallèle', async () => {
    const jeton = await proprietaire();
    seDeconnecter(m.base, PROVENANCE, jeton);
    expect(lireSession(m.base.db, jeton)).toBeNull();
    expect((await seConnecter(m.base, PROVENANCE, { identifiant: 'CAMILLE', motDePasse: MOT })).ok).toBe(true);
    const essais = await Promise.all(
      Array.from({ length: 8 }, () => seConnecter(m.base, PROVENANCE, { identifiant: 'camille', motDePasse: 'faux mot de passe' })),
    );
    expect(essais.filter((e) => !e.ok && e.message.startsWith('Trop'))).toHaveLength(3);
    const bloque = await seConnecter(m.base, PROVENANCE, { identifiant: 'camille', motDePasse: MOT });
    expect(bloque).toMatchObject({ ok: false, message: expect.stringContaining('Trop') });
    const plusTard = new Date(Date.now() + 16 * 60_000);
    expect((await seConnecter(m.base, PROVENANCE, { identifiant: 'camille', motDePasse: MOT }, plusTard)).ok).toBe(true);
  });

  it('donne la même réponse à un compte inconnu', async () => {
    await proprietaire();
    const inconnu = await seConnecter(m.base, PROVENANCE, { identifiant: 'personne', motDePasse: MOT });
    const faux = await seConnecter(m.base, PROVENANCE, { identifiant: 'camille', motDePasse: 'faux mot de passe' });
    expect(inconnu).toEqual(faux);
  });

  it('demande le second facteur, accepte un code de secours une seule fois', async () => {
    const jeton = await proprietaire();
    const demande = { ...PROVENANCE, jeton };
    const action = { nom: 'compte.totp', roles: TOUS };
    const { secret } = executer(m.base, demande, action, preparerTotp);
    const t = new Date('2027-01-01T00:00:00Z');
    expect(() => executer(m.base, demande, action, (e) => activerTotp(e, '000000x'))).toThrow(SaisieInvalide);
    const codes = executer(m.base, demande, action, (e) =>
      activerTotp(e, codeTotp(depuisBase32(secret), Date.now() / 1000)),
    );
    expect(codes).toHaveLength(10);
    expect(JSON.stringify(m.base.db.prepare('SELECT * FROM codes_secours').all())).not.toContain(codes[0]);
    const entrer = (code?: string, quand = new Date()) =>
      seConnecter(m.base, PROVENANCE, { identifiant: 'camille', motDePasse: MOT, code }, quand).then((r) => r.ok);
    expect(await entrer()).toBe(false);
    const plusTard = new Date(Date.now() + 120_000);
    expect(await entrer(codeTotp(depuisBase32(secret), plusTard.getTime() / 1000), plusTard)).toBe(true);
    expect(await entrer(codeTotp(depuisBase32(secret), t.getTime() / 1000))).toBe(false);
    expect(await entrer(codes[0]!.toLowerCase())).toBe(true);
    expect(await entrer(codes[0])).toBe(false);
  });

  it('ferme les autres sessions quand le mot de passe change', async () => {
    const jeton = await proprietaire();
    const autre = await seConnecter(m.base, PROVENANCE, { identifiant: 'camille', motDePasse: MOT });
    const nouvelle = await hacher('un autre mot de passe');
    executer(m.base, { ...PROVENANCE, jeton }, { nom: 'compte.mdp', roles: TOUS }, (e) => changerMotDePasse(e, nouvelle));
    expect(lireSession(m.base.db, jeton)).not.toBeNull();
    expect(autre.ok && lireSession(m.base.db, autre.jeton)).toBeNull();
  });
});
