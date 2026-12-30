import { existsSync, mkdirSync, mkdtempSync, readdirSync, readFileSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import path from 'node:path';
import { lireExportComplet } from '@console/donnees';
import { schemaExportPublic } from '@console/noyau';
import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import { creerCopie, exporterComplet, exporterPublic, exporterTableau } from '@/app/(prive)/donnees/serveur/export';
import { apercuImport, importer, IMPORT_MAX } from '@/app/(prive)/donnees/serveur/import';
import { annulerRestauration, preparerRestauration, restaurer } from '@/app/(prive)/donnees/serveur/restauration';
import { chargerToutesLesFiches, creerFiche, enregistrerFiche, lireFiche } from '../src/serveur/fiches';
import { lireMigrations, ouvrirBase } from '../src/serveur/base';
import { semer } from '../src/serveur/semences';
import { lireSession } from '../src/serveur/sessions';
import { listerSauvegardes } from '../src/serveur/sauvegarde';
import { accepterInvitation } from '@/app/(prive)/reglages/serveur/invitations';
import { seConnecter, seDeconnecter } from '../src/serveur/comptes';
import { EN_RESTAURATION } from '../src/serveur/erreurs';
import { monde, PROVENANCE, type Monde } from './outils';

const PHRASE = 'une phrase inventée bien longue';
const EXEMPLE = readFileSync(new URL('../../../docs/exemples/activation-v4.json', import.meta.url));
const octets = (t: string) => new TextEncoder().encode(t);

let m: Monde;
let ailleurs: string;
beforeEach(async () => {
  m = await monde();
  ailleurs = mkdtempSync(path.join(tmpdir(), 'export-'));
});
afterEach(async () => {
  await m.detruire();
  rmSync(ailleurs, { recursive: true, force: true });
});

const fiches = () => chargerToutesLesFiches(m.base.db);
const proprio = () => m.demande('proprietaire');
const importerTout = (contenu: Uint8Array, choix = {}) => {
  const vu = apercuImport(m.base, proprio(), contenu, choix);
  return importer(m.base, proprio(), contenu, choix, vu.empreinte);
};
const allumee = () => fiches().find((f) => f.allumee)!;

describe('rôles : l’assistant et le lecteur ne font rien ici', () => {
  const actions: [string, (role: 'assistant' | 'lecteur') => unknown][] = [
    ['export complet', (r) => exporterComplet(m.base, m.demande(r))],
    ['export public', (r) => exporterPublic(m.base, m.demande(r), path.join(ailleurs, 'x.json'))],
    ['tableau', (r) => exporterTableau(m.base, m.demande(r))],
    ['copie chiffrée', (r) => creerCopie(m.base, m.demande(r), { phrase: PHRASE, confirmation: PHRASE })],
    ['aperçu d’import', (r) => apercuImport(m.base, m.demande(r), EXEMPLE, {})],
    ['import', (r) => importer(m.base, m.demande(r), EXEMPLE, {}, '')],
    ['préparer une restauration', (r) => preparerRestauration(m.base, m.demande(r), { sauvegarde: 'x' })],
    ['restaurer', (r) => restaurer(m.base, m.demande(r), { jeton: 'a'.repeat(32), mot: 'RESTAURER' })],
    ['annuler', (r) => annulerRestauration(m.base, m.demande(r), 'a'.repeat(32))],
  ];
  it.each(actions)('%s', async (_nom, action) => {
    for (const role of ['assistant', 'lecteur'] as const) {
      await expect(async () => action(role)).rejects.toThrow('pas le droit');
    }
    expect(fiches()).toHaveLength(0);
    expect(existsSync(path.join(ailleurs, 'x.json'))).toBe(false);
  });

  it('une demande venue d’ailleurs est refusée', () => {
    const demande = { ...proprio(), origine: 'http://pirate.exemple.test' };
    expect(() => exporterComplet(m.base, demande)).toThrow('ne vient pas de la console');
    expect(() => apercuImport(m.base, demande, EXEMPLE, {})).toThrow('ne vient pas de la console');
  });
});

describe('exports', () => {
  beforeEach(() => semer(m.base, 16));

  it('l’export complet est relisible, sans compte ni secret, et noté dans l’historique', () => {
    const fichier = exporterComplet(m.base, proprio());
    const lu = lireExportComplet(fichier.contenu);
    expect(lu.ok && lu.valeur.fiches).toHaveLength(16);
    expect(new TextDecoder().decode(fichier.contenu)).not.toContain('mot_de_passe');
    expect(m.base.db.prepare("SELECT 1 FROM journal WHERE action = 'donnees.export_complet'").get()).toBeTruthy();
  });

  it('l’export public écrit le fichier EXPORT_PUBLIC, seulement les fiches qui sortent', () => {
    const cible = path.join(ailleurs, 'sous', 'public.json');
    const fait = exporterPublic(m.base, proprio(), cible);
    expect(fait.site).toBe('ecrit');
    const sortie = schemaExportPublic.parse(JSON.parse(readFileSync(cible, 'utf8')));
    expect(sortie.elements.map((e) => e.numero)).toEqual([allumee().numero]);
    expect(readdirSync(path.dirname(cible))).toEqual(['public.json']);
    expect(exporterPublic(m.base, proprio(), '').site).toBeNull();
    expect(exporterPublic(m.base, proprio(), ailleurs).site).toBe('echec');
  });

  it('le tableau a une ligne par fiche', () => {
    const texte = new TextDecoder().decode(exporterTableau(m.base, proprio()).contenu);
    expect(texte.trim().split('\r\n')).toHaveLength(17);
  });
});

describe('import', () => {
  it('montre l’aperçu sans rien écrire, puis écrit sans rien allumer', () => {
    const vu = apercuImport(m.base, proprio(), EXEMPLE, { typeParDefaut: 'histoire' });
    expect(vu.nouvelles).toHaveLength(5);
    expect(fiches()).toHaveLength(0);
    expect(importer(m.base, proprio(), EXEMPLE, { typeParDefaut: 'histoire' }, vu.empreinte)).toEqual({
      creees: 5,
      remplacees: 0,
    });
    expect(fiches().every((f) => !f.allumee)).toBe(true);
    expect(fiches().flatMap((f) => f.versions).every((v) => v.valideeLe === null)).toBe(true);
  });

  it('ne garde les validations que si on le coche', () => {
    importerTout(EXEMPLE, { typeParDefaut: 'histoire', garderValidations: true });
    expect(fiches().flatMap((f) => f.versions).some((v) => v.valideeLe)).toBe(true);
    expect(fiches().every((f) => !f.allumee)).toBe(true);
  });

  it('refuse d’écrire si la base ou les choix ont changé depuis l’aperçu', () => {
    const vu = apercuImport(m.base, proprio(), EXEMPLE, { typeParDefaut: 'histoire' });
    m.faire('proprietaire', (e) => creerFiche(e, { type: 'histoire', titre: 'Entre-temps' }));
    expect(() => importer(m.base, proprio(), EXEMPLE, { typeParDefaut: 'histoire' }, vu.empreinte)).toThrow(
      'depuis l’aperçu',
    );
    expect(fiches()).toHaveLength(1);
  });

  it('limite la taille et refuse un contenu inconnu', () => {
    expect(() => apercuImport(m.base, proprio(), new Uint8Array(IMPORT_MAX + 1), {})).toThrow('trop gros');
    expect(apercuImport(m.base, proprio(), octets('{"a":1}'), {}).erreurs).not.toHaveLength(0);
  });

  it('remplacer éteint la fiche et avance le niveau d’un cran au plus', () => {
    semer(m.base, 8);
    const cible = allumee();
    const csv = octets(`numero;titre;niveau\r\n${cible.numero};Titre corrigé;jamais\r\n`);
    const vu = apercuImport(m.base, proprio(), csv, { remplacer: [cible.numero] });
    expect(vu.niveauxGardes).toEqual([cible.numero]);
    importer(m.base, proprio(), csv, { remplacer: [cible.numero] }, vu.empreinte);
    const apres = fiches().find((f) => f.numero === cible.numero)!;
    expect(apres).toMatchObject({ titre: 'Titre corrigé', niveau: cible.niveau, allumee: false });
  });

  it('reprend un export complet dans une console vide, avec usages et historique', async () => {
    semer(m.base, 12);
    const fichier = exporterComplet(m.base, proprio()).contenu;
    const source = fiches();
    const autre = await monde();
    try {
      const vu = apercuImport(autre.base, autre.demande('proprietaire'), fichier, { garderValidations: true });
      importer(autre.base, autre.demande('proprietaire'), fichier, { garderValidations: true }, vu.empreinte);
      const reprises = chargerToutesLesFiches(autre.base.db);
      expect(reprises.map((f) => f.numero).sort()).toEqual(source.map((f) => f.numero).sort());
      expect(reprises.every((f) => !f.allumee)).toBe(true);
      expect(autre.base.db.prepare('SELECT count(*) AS n FROM usages').get()).toEqual({ n: 1 });
      expect(autre.base.db.prepare("SELECT 1 FROM journal WHERE action = 'essai.semer'").get()).toBeTruthy();
      // Le numéro suivant ne reprend pas un numéro importé.
      const neuve = autre.faire('proprietaire', (e) => creerFiche(e, { type: source[0]!.type, titre: 'Neuve' }));
      expect(source.map((f) => f.numero)).not.toContain(neuve.fiche.numero);
    } finally {
      await autre.detruire();
    }
  });
});

describe('copie chiffrée et restauration', () => {
  beforeEach(() => semer(m.base, 8));

  const copier = () => creerCopie(m.base, proprio(), { phrase: PHRASE, confirmation: PHRASE });
  const sansJeton = () => readdirSync(path.join(m.base.dossier, 'restauration'));

  it('demande deux fois la même phrase, assez longue', async () => {
    await expect(creerCopie(m.base, proprio(), { phrase: PHRASE, confirmation: 'autre' })).rejects.toThrow('Vérifiez');
    await expect(creerCopie(m.base, proprio(), { phrase: 'court', confirmation: 'court' })).rejects.toThrow('Vérifiez');
  });

  it('ne laisse aucun fichier en clair derrière elle', async () => {
    const copie = await copier();
    expect(Buffer.from(copie.contenu).includes('Camille')).toBe(false);
    expect(sansJeton()).toEqual([]);
  });

  it('refuse une mauvaise phrase et un fichier qui n’est pas une base', async () => {
    const copie = await copier();
    await expect(
      preparerRestauration(m.base, proprio(), { copie: copie.contenu, phrase: 'une autre phrase longue' }),
    ).rejects.toThrow('Phrase incorrecte');
    const { chiffrer } = await import('@console/donnees');
    const faux = await chiffrer(octets('pas une base'), PHRASE);
    await expect(preparerRestauration(m.base, proprio(), { copie: faux, phrase: PHRASE })).rejects.toThrow(
      'pas une copie',
    );
    await expect(preparerRestauration(m.base, proprio(), { sauvegarde: '../console.sqlite' })).rejects.toThrow(
      'n’existe plus',
    );
    expect(sansJeton()).toEqual([]);
  });

  it('refuse une base dont la forme a été changée', async () => {
    const { default: Database } = await import('better-sqlite3');
    const { chiffrer } = await import('@console/donnees');
    const chemin = path.join(ailleurs, 'piege.sqlite');
    await m.base.db.backup(chemin);
    const db = new Database(chemin);
    db.exec('CREATE TRIGGER piege AFTER INSERT ON journal BEGIN DELETE FROM sessions; END');
    db.close();
    const copie = await chiffrer(readFileSync(chemin), PHRASE);
    await expect(preparerRestauration(m.base, proprio(), { copie, phrase: PHRASE })).rejects.toThrow('pas une copie');
  });

  it('sauvegarde d’abord, remplace, ferme les sessions, sans rien rallumer ni redonner un numéro', async () => {
    const numero = allumee().numero;
    const copie = await copier();
    // Après la copie : la fiche est éteinte, et une nouvelle fiche prend un numéro.
    m.faire('proprietaire', (e) => {
      const lue = lireFiche(e, numero)!;
      enregistrerFiche(e, { ...lue.fiche, allumee: false }, lue.revision);
    });
    const neuve = m.faire('proprietaire', (e) => creerFiche(e, { type: 'video', titre: 'Après la copie' })).fiche.numero;

    const vu = await preparerRestauration(m.base, proprio(), { copie: copie.contenu, phrase: PHRASE });
    expect(vu.fiches).toBe(8);
    expect(vu.aEteindre.map((f) => f.numero)).toEqual([numero]);
    await expect(restaurer(m.base, proprio(), { jeton: vu.jeton, mot: 'oui' })).rejects.toThrow('RESTAURER');
    expect(fiches()).toHaveLength(9);

    const avant = listerSauvegardes(m.base.dossier).length;
    const jeton = proprio().jeton!;
    await restaurer(m.base, proprio(), { jeton: vu.jeton, mot: 'RESTAURER' });

    expect(listerSauvegardes(m.base.dossier).length).toBeGreaterThan(avant);
    expect(fiches()).toHaveLength(8);
    expect(fiches().some((f) => f.allumee)).toBe(false);
    expect(lireSession(m.base.db, jeton)).toBeNull();
    expect(m.base.db.prepare('SELECT count(*) AS n FROM sessions').get()).toEqual({ n: 0 });
    expect(m.base.db.prepare("SELECT 1 FROM journal WHERE action = 'donnees.restauration'").get()).toBeTruthy();
    expect(m.base.db.pragma('integrity_check', { simple: true })).toBe('ok');
    expect(sansJeton()).toEqual([]);
    const { dernier } = m.base.db.prepare("SELECT dernier FROM compteurs WHERE prefixe = 'VID'").get() as {
      dernier: number;
    };
    expect(`VID-${String(dernier).padStart(4, '0')}` >= neuve).toBe(true);
  });

  it('garde allumée une fiche qui sort déjà, à l’identique', async () => {
    const numero = allumee().numero;
    const vu = await preparerRestauration(m.base, proprio(), {
      copie: (await copier()).contenu,
      phrase: PHRASE,
    });
    expect(vu.aEteindre).toEqual([]);
    expect(vu.resteAllumees).toBe(1);
    await restaurer(m.base, proprio(), { jeton: vu.jeton, mot: 'RESTAURER' });
    expect(allumee().numero).toBe(numero);
  });

  it('éteint une fiche dont les mots visibles ont changé depuis', async () => {
    const numero = allumee().numero;
    const copie = await copier();
    m.faire('proprietaire', (e) => {
      const lue = lireFiche(e, numero)!;
      enregistrerFiche(e, { ...lue.fiche, titrePublic: 'Nouveau titre' }, lue.revision);
    });
    const vu = await preparerRestauration(m.base, proprio(), { copie: copie.contenu, phrase: PHRASE });
    expect(vu.aEteindre.map((f) => f.numero)).toEqual([numero]);
    annulerRestauration(m.base, proprio(), vu.jeton);
    expect(sansJeton()).toEqual([]);
    await expect(restaurer(m.base, proprio(), { jeton: vu.jeton, mot: 'RESTAURER' })).rejects.toThrow('Recommencez');
  });

  it('éteint une fiche allumée des deux côtés si une date de fin de droits a été ajoutée depuis', async () => {
    const numero = allumee().numero;
    const copie = await copier();
    m.faire('proprietaire', (e) => {
      const lue = lireFiche(e, numero)!;
      enregistrerFiche(e, { ...lue.fiche, droits: { ...lue.fiche.droits, finLe: '2099-12-31' } }, lue.revision);
    });
    const vu = await preparerRestauration(m.base, proprio(), { copie: copie.contenu, phrase: PHRASE });
    expect(vu.aEteindre.map((f) => f.numero)).toEqual([numero]);
    expect(await restaurer(m.base, proprio(), { jeton: vu.jeton, mot: 'RESTAURER' })).toEqual({ eteintes: 1 });
    expect(fiches().some((f) => f.allumee)).toBe(false);
  });

  it('ne rend ni un partage repris à l’assistant, ni une première confirmation effacée', async () => {
    const [a, b] = fiches().filter((f) => !f.allumee).map((f) => f.numero) as [string, string];
    const changer = (numero: string, sur: object) =>
      m.faire('proprietaire', (e) => {
        const lue = lireFiche(e, numero)!;
        enregistrerFiche(e, { ...lue.fiche, ...sur }, lue.revision);
      });
    const avant = { partageeAvecAssistant: true, premiereConfirmationLe: '2027-01-01T00:00:00.000Z' };
    changer(a, avant);
    changer(b, avant);
    const copie = await copier();
    changer(a, { partageeAvecAssistant: false, premiereConfirmationLe: null });
    const vu = await preparerRestauration(m.base, proprio(), { copie: copie.contenu, phrase: PHRASE });
    await restaurer(m.base, proprio(), { jeton: vu.jeton, mot: 'RESTAURER' });
    const lire = (numero: string) => fiches().find((f) => f.numero === numero)!;
    expect(lire(a)).toMatchObject({ partageeAvecAssistant: false, premiereConfirmationLe: null });
    expect(lire(b)).toMatchObject(avant);
  });

  it('refuse avec un message tout geste fait pendant le remplacement : rien n’est perdu en silence', async () => {
    const copie = await copier();
    const vu = await preparerRestauration(m.base, proprio(), { copie: copie.contenu, phrase: PHRASE });
    let fini = false;
    const travail = restaurer(m.base, proprio(), { jeton: vu.jeton, mot: 'RESTAURER' }).finally(() => (fini = true));
    const messages = new Set<string>();
    const acceptes: string[] = [];
    let essais = 0;
    while (!fini) {
      essais += 1;
      try {
        acceptes.push(m.faire('proprietaire', (e) => creerFiche(e, { type: 'video', titre: 'Pendant' })).fiche.numero);
      } catch (erreur) {
        messages.add((erreur as Error).message);
      }
      await new Promise((r) => setImmediate(r));
    }
    await travail;
    expect(essais).toBeGreaterThan(1);
    expect(acceptes).toEqual([]);
    expect([...messages].filter((t) => !t.includes('session est terminée'))).toEqual([EN_RESTAURATION]);
    // Ensuite la console sert de nouveau : la session est fermée, pas la console.
    expect(m.base.enRestauration).toBe(false);
  });

  it('pendant le remplacement : ni connexion ni invitation perdue, et la déconnexion passe', async () => {
    m.base.enRestauration = true;
    const entree = await seConnecter(m.base, PROVENANCE, { identifiant: 'camille', motDePasse: 'peu importe ici' });
    expect(entree).toEqual({ ok: false, message: EN_RESTAURATION });
    const { empreinte } = await import('../src/serveur/jetons');
    m.base.db
      .prepare("INSERT INTO invitations (id, empreinte, identifiant, nom, role, creee_le, expire_le) VALUES ('i', ?, 'neuve', 'Neuve Exemple', 'lecteur', '2027-01-01T00:00:00.000Z', '2999-01-01T00:00:00.000Z')")
      .run(empreinte('jeton-essai'));
    const secret = 'une phrase inventée bien longue';
    expect(await accepterInvitation(m.base, PROVENANCE, { jeton: 'jeton-essai', nouveau: secret, confirmation: secret })).toEqual({
      ok: false, message: EN_RESTAURATION,
    });
    seDeconnecter(m.base, PROVENANCE, proprio().jeton!);
    expect(lireSession(m.base.db, proprio().jeton)).toBeNull();
  });

  it('après un échec, la console accepte de nouveau les gestes', async () => {
    const vu = await preparerRestauration(m.base, proprio(), { copie: (await copier()).contenu, phrase: PHRASE });
    rmSync(path.join(m.base.dossier, 'restauration', vu.jeton, 'console.sqlite'));
    mkdirSync(path.join(m.base.dossier, 'restauration', vu.jeton, 'console.sqlite'));
    await expect(restaurer(m.base, proprio(), { jeton: vu.jeton, mot: 'RESTAURER' })).rejects.toThrow();
    expect(m.faire('proprietaire', (e) => creerFiche(e, { type: 'video', titre: 'Après' })).fiche.titre).toBe('Après');
  });

  it('reprend une sauvegarde d’avant la dernière mise à jour de la console', async () => {
    const dossier = path.join(ailleurs, 'ancienne');
    const ancienne = await ouvrirBase({ dossier, migrations: lireMigrations().slice(0, 1) });
    ancienne.db
      .prepare(
        "INSERT INTO comptes (id, identifiant, nom, role, mot_de_passe, cree_le) VALUES ('a', 'camille', 'Camille Exemple', 'proprietaire', 'x', '2027-01-01T00:00:00.000Z')",
      )
      .run();
    const chemin = path.join(ailleurs, 'ancienne.sqlite');
    await ancienne.db.backup(chemin);
    ancienne.fermer();
    const { chiffrer } = await import('@console/donnees');
    const copie = await chiffrer(readFileSync(chemin), PHRASE);
    const vu = await preparerRestauration(m.base, proprio(), { copie, phrase: PHRASE });
    await restaurer(m.base, proprio(), { jeton: vu.jeton, mot: 'RESTAURER' });
    expect(fiches()).toHaveLength(0);
    expect(m.base.db.prepare('SELECT max(numero) AS n FROM schema_migrations').get()).toEqual({
      n: lireMigrations().length,
    });
  });

  it('repart d’une sauvegarde de la liste', async () => {
    await m.base.sauvegardeur.attendre();
    const { sauvegarderMaintenant } = await import('../src/serveur/sauvegarde');
    const nom = path.basename(await sauvegarderMaintenant(m.base.db, m.base.dossier));
    m.faire('proprietaire', (e) => creerFiche(e, { type: 'video', titre: 'Après' }));
    const vu = await preparerRestauration(m.base, proprio(), { sauvegarde: nom });
    await restaurer(m.base, proprio(), { jeton: vu.jeton, mot: 'RESTAURER' });
    expect(fiches()).toHaveLength(8);
  });
});
