/** Lot 12 : les images, de l'entrée à la sortie, sur une vraie base. Images fabriquées ici : des aplats. */
import { mkdtempSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import path from 'node:path';
import { LIMITES, ecrireExportComplet, lireExportComplet } from '@console/donnees';
import { versionEnAttente, versionValidee, type Role } from '@console/noyau';
import sharp from 'sharp';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { exporterComplet, exporterPublic, creerCopie } from '@/app/(prive)/donnees/serveur/export';
import { apercuImport, importer, preparerImagesImport } from '@/app/(prive)/donnees/serveur/import';
import { preparerRestauration, restaurer } from '@/app/(prive)/donnees/serveur/restauration';
import * as actions from '../src/app/(prive)/fiches/actions';
import { versSaisie } from '../src/app/(prive)/fiches/saisie';
import { GET } from '../src/app/images/[empreinte]/route';
import { lireMigrations, ouvrirBase } from '../src/serveur/base';
import { chargerToutesLesFiches, creerFiche, enregistrerFiche, lireFiche, type NouvelleFiche } from '../src/serveur/fiches';
import { enregistrerImage, lireImage } from '../src/serveur/images';
import { FORMAT_REFUSE, IMAGE_ABIMEE, IMAGE_GRANDE, IMAGE_LOURDE, IMAGE_VIDE, aSonTour, traiterImage } from '../src/serveur/traitement-images';
import { PROVENANCE, monde, type Monde } from './outils';

const demande = vi.hoisted(() => ({ jeton: null as string | null, origine: '', hote: '' }));
vi.mock('next/headers', () => ({
  cookies: async () => ({ get: () => (demande.jeton ? { value: demande.jeton } : undefined) }),
  headers: async () => new Headers({ origin: demande.origine, host: demande.hote }),
}));
vi.mock('next/cache', () => ({ revalidatePath: () => {} }));
vi.mock('next/navigation', () => ({
  redirect: (adresse: string) => {
    throw new Error(`REDIRECTION ${adresse}`);
  },
  notFound: () => {
    throw new Error('INTROUVABLE');
  },
}));

let m: Monde;
beforeEach(async () => {
  m = await monde();
  (globalThis as { baseConsole?: unknown }).baseConsole = Promise.resolve(m.base);
  Object.assign(demande, PROVENANCE);
});
afterEach(async () => {
  delete (globalThis as { baseConsole?: unknown }).baseConsole;
  await m.detruire();
});
const comme = (role: Role | null) => {
  demande.jeton = role ? m.demande(role).jeton : null;
};

const aplat = (r: number, width = 60, height = 40) =>
  sharp({ create: { width, height, channels: 3, background: { r, g: 90, b: 160 } } });
const jpeg = (r = 10) => aplat(r).jpeg().toBuffer();
const png = (r = 20) => aplat(r).png().toBuffer();

const ranger = async (r: number) => {
  const image = await traiterImage(await png(r));
  return m.faire('proprietaire', (e) => enregistrerImage(e, image));
};
const version = (image: string | null, validee = true, numero = 1) => ({
  numero,
  textePublic: 'Camille Exemple présente une photo inventée.',
  creeeLe: '2027-01-02T00:00:00.000Z',
  creeePar: 'camille',
  valideeLe: validee ? '2027-01-03T00:00:00.000Z' : null,
  valideePar: validee ? 'camille' : null,
  ...(image ? { image } : {}),
});
const creer = (saisie: Partial<NouvelleFiche> = {}) =>
  m.faire('proprietaire', (e) => creerFiche(e, { type: 'photo', titre: 'Photo inventée', ...saisie }));
const lue = (numero: string) => lireFiche(m.lecture('proprietaire'), numero)!;
const fiches = () => chargerToutesLesFiches(m.base.db);
const allumer = (numero: string) =>
  m.faire('proprietaire', (e) => {
    const l = lireFiche(e, numero)!;
    enregistrerFiche(e, { ...l.fiche, allumee: true, allumeeLe: e.maintenant }, l.revision);
  });

/** L'adresse de redirection (succès) ou l'état rendu (refus). */
async function appeler(action: (a: object, d: FormData) => Promise<actions.EtatFiche>, champs: Record<string, string | Blob>) {
  const d = new FormData();
  for (const [nom, valeur] of Object.entries(champs)) d.append(nom, valeur);
  try {
    return { etat: await action({}, d), vers: null };
  } catch (erreur) {
    const vers = /^REDIRECTION (.*)$/.exec((erreur as Error).message)?.[1];
    if (!vers) throw erreur;
    return { etat: null, vers };
  }
}
const fichier = (octets: Buffer, nom = 'essai.jpg') => new File([new Uint8Array(octets)], nom, { type: 'image/jpeg' });
const edition = (numero: string, plus: Record<string, string | Blob>) => {
  const l = lue(numero);
  const avant = versSaisie(l.fiche);
  return { numero, revision: String(l.revision), avant: JSON.stringify(avant), titre: avant.titre, texte: avant.texte, ...plus };
};

describe('à l’entrée, tout est réencodé', () => {
  it('ne garde aucune information cachée, ni lieu, ni appareil, ni auteur', async () => {
    const avecLieu = await aplat(30)
      .withExif({
        IFD0: { Make: 'Appareil Invente', Artist: 'Camille Exemple' },
        IFD3: { GPSLatitudeRef: 'N', GPSLatitude: '48/1 0/1 0/1', GPSLongitudeRef: 'E', GPSLongitude: '2/1 0/1 0/1' },
      })
      .jpeg()
      .toBuffer();
    expect((await sharp(avecLieu).metadata()).exif?.includes('Appareil Invente')).toBe(true);
    const sortie = await traiterImage(avecLieu);
    for (const octets of [sortie.octets, sortie.vignette]) {
      const lu = await sharp(octets).metadata();
      expect([lu.format, lu.exif, lu.xmp, lu.iptc, lu.icc]).toEqual(['webp', undefined, undefined, undefined, undefined]);
      expect(octets.includes('Appareil') || octets.includes('Camille')).toBe(false);
    }
  });

  it('remet droite une photo tournée', async () => {
    const tournee = await aplat(40, 80, 40).withMetadata({ orientation: 6 }).jpeg().toBuffer();
    const sortie = await traiterImage(tournee);
    expect([sortie.largeur, sortie.hauteur]).toEqual([40, 80]);
    expect((await sharp(sortie.octets).metadata()).orientation).toBeUndefined();
  });

  it('réduit à 2000 points au plus, avec une vignette de 480, sans jamais agrandir', async () => {
    const grande = await traiterImage(await aplat(50, 3000, 1500).jpeg().toBuffer());
    expect([grande.largeur, grande.hauteur]).toEqual([2000, 1000]);
    expect((await sharp(grande.vignette).metadata()).width).toBe(480);
    const petite = await traiterImage(await jpeg(51));
    expect([petite.largeur, petite.hauteur]).toEqual([60, 40]);
  });

  it('reconnaît JPEG, PNG, WebP et AVIF par leur contenu', async () => {
    for (const octets of [await jpeg(), await png(), await aplat(1).webp().toBuffer(), await aplat(2).avif().toBuffer()]) {
      expect((await traiterImage(octets)).largeur).toBe(60);
    }
  });

  it('ne garde que la première image d’une animation', async () => {
    const points = Buffer.alloc(20 * 40 * 3, 200);
    points.fill(10, points.length / 2);
    const anime = await sharp(points, { raw: { width: 20, height: 40, channels: 3, pageHeight: 20 } })
      .webp({ loop: 0, delay: [100, 100] })
      .toBuffer();
    expect((await sharp(anime).metadata()).pages).toBe(2);
    const sortie = await traiterImage(anime);
    expect([sortie.largeur, sortie.hauteur]).toEqual([20, 20]);
    expect((await sharp(sortie.octets).metadata()).pages).toBeUndefined();
  });

  const heic = Buffer.concat([Buffer.from([0, 0, 0, 24]), Buffer.from('ftypheic\0\0\0\0mif1heic')]);
  it.each([
    ['un faux JPEG', Buffer.from('ceci n’est pas une image'), FORMAT_REFUSE],
    ['un SVG', Buffer.from('<svg xmlns="http://www.w3.org/2000/svg" width="4" height="4"/>'), FORMAT_REFUSE],
    ['un PDF', Buffer.from('%PDF-1.7\n'), FORMAT_REFUSE],
    ['un HEIC', heic, FORMAT_REFUSE],
    ['un fichier vide', Buffer.alloc(0), IMAGE_VIDE],
    ['un JPEG réduit à son début', Buffer.from([0xff, 0xd8, 0xff, 0xe0, 0, 4, 1, 2]), IMAGE_ABIMEE],
    ['un fichier de plus de 12 Mo', Buffer.alloc(LIMITES.image + 1, 0xff), IMAGE_LOURDE],
  ])('refuse %s avec une phrase', async (_nom, octets, message) => {
    await expect(traiterImage(octets)).rejects.toThrow(message);
  });

  it('refuse un fichier coupé en route', async () => {
    const bruit = Buffer.from(Array.from({ length: 200 * 200 * 3 }, (_, i) => (i * 7919) % 251));
    const entier = await sharp(bruit, { raw: { width: 200, height: 200, channels: 3 } }).jpeg().toBuffer();
    await expect(traiterImage(entier.subarray(0, entier.length / 2))).rejects.toThrow(IMAGE_ABIMEE);
  });

  it('refuse une image énorme en points', async () => {
    const enorme = await aplat(3, 7100, 7100).png().toBuffer();
    await expect(traiterImage(enorme)).rejects.toThrow(IMAGE_GRANDE);
  });

  it('ne traite que deux images à la fois', async () => {
    let actives = 0;
    let maximum = 0;
    await Promise.all(
      Array.from({ length: 6 }, () =>
        aSonTour(async () => {
          maximum = Math.max(maximum, (actives += 1));
          await new Promise((suite) => setTimeout(suite, 5));
          actives -= 1;
        }),
      ),
    );
    expect(maximum).toBe(2);
  });
});

describe('les gestes', () => {
  it('ajouter avec une image seule : une version en attente, à valider', async () => {
    comme('proprietaire');
    const r = await appeler(actions.ajouterFiche, { type: 'photo', titre: 'Photo inventée', texte: '', fichierImage: fichier(await jpeg()) });
    expect(r.vers).toContain('ajoutee');
    const f = fiches()[0]!;
    expect(versionEnAttente(f)).toMatchObject({ numero: 1, textePublic: '' });
    expect(versionEnAttente(f)!.image).toMatch(/^[a-f0-9]{64}$/);
    await appeler(actions.validerMots, { numero: f.numero, revision: String(lue(f.numero).revision), version: '1' });
    expect(versionValidee(fiches()[0]!)!.image).toBe(f.versions[0]!.image);
  });

  it('remplacer puis retirer : la validée reste, rien ne s’efface ; reprendre rend l’ancienne', async () => {
    comme('proprietaire');
    const a = await ranger(1);
    const { numero } = creer({ versions: [version(a)] }).fiche;
    allumer(numero);
    await appeler(actions.modifierFiche, edition(numero, { fichierImage: fichier(await jpeg(200)) }));
    let f = lue(numero).fiche;
    const b = versionEnAttente(f)!.image!;
    expect(b).not.toBe(a);
    expect([versionValidee(f)!.image, f.allumee]).toEqual([a, true]);
    await appeler(actions.modifierFiche, edition(numero, { retirerImage: 'oui' }));
    f = lue(numero).fiche;
    expect([versionEnAttente(f)!.numero, versionEnAttente(f)!.image, versionValidee(f)!.image]).toEqual([3, undefined, a]);
    await appeler(actions.reprendreVersion, { numero, revision: String(lue(numero).revision), version: '2' });
    expect(versionEnAttente(lue(numero).fiche)!.image).toBe(b);
    expect(m.base.db.prepare('SELECT count(*) AS n FROM images').get()).toEqual({ n: 2 });
    expect(() => m.base.db.prepare('DELETE FROM images').run()).toThrow('ne se supprime pas');
    expect(() => m.base.db.prepare('UPDATE versions SET image = NULL WHERE numero = 1').run()).toThrow('ne change pas');
  });

  it('un champ de fichier laissé vide ne change rien, quel que soit son nom', async () => {
    comme('proprietaire');
    const { numero } = creer({ versions: [version(await ranger(1))] }).fiche;
    for (const nom of ['', 'blob', 'undefined']) {
      const r = await appeler(actions.modifierFiche, edition(numero, { fichierImage: new File([], nom), photoImage: new File([], nom) }));
      expect(r.vers).toContain('modifiee');
    }
    expect(lue(numero).fiche.versions).toHaveLength(1);
    // Un vrai fichier vide, lui, est signalé.
    const r = await appeler(actions.modifierFiche, edition(numero, { fichierImage: new File([], 'vide.jpg') }));
    expect(r.etat!.message).toBe(IMAGE_VIDE);
  });

  it('un refus garde la saisie et ne range rien', async () => {
    comme('proprietaire');
    const r = await appeler(actions.ajouterFiche, { type: 'photo', titre: 'Gardé', texte: 'Mes mots.', fichierImage: fichier(Buffer.from('<svg/>')) });
    expect(r.etat).toMatchObject({ message: FORMAT_REFUSE, champs: { image: FORMAT_REFUSE }, valeurs: { titre: 'Gardé', texte: 'Mes mots.' } });
    expect(fiches()).toHaveLength(0);
    // La fiche elle-même est refusée : l'image n'est pas rangée non plus.
    await appeler(actions.ajouterFiche, { type: 'photo', titre: '', fichierImage: fichier(await jpeg()) });
    expect(m.base.db.prepare('SELECT count(*) AS n FROM images').get()).toEqual({ n: 0 });
  });

  it('le lecteur et l’inconnu ne font rien travailler', async () => {
    for (const role of ['lecteur', null] as const) {
      comme(role);
      const r = await appeler(actions.ajouterFiche, { type: 'photo', titre: 'x', fichierImage: fichier(Buffer.from('<svg/>')) });
      expect(r.etat!.message).not.toBe(FORMAT_REFUSE);
    }
    expect(fiches()).toHaveLength(0);
  });

  it('au-delà de 40 Mo en tout, l’image est refusée clairement', async () => {
    m.base.db
      .prepare("INSERT INTO images VALUES (?, x'00', x'00', 1, 1, ?, '2027-01-01T00:00:00.000Z')")
      .run('f'.repeat(64), LIMITES.images - 10);
    comme('proprietaire');
    const r = await appeler(actions.ajouterFiche, { type: 'photo', titre: 'x', fichierImage: fichier(await jpeg()) });
    expect(r.etat!.message).toContain('40 Mo au plus en tout');
    expect(fiches()).toHaveLength(0);
  });
});

describe('qui peut lire une image', () => {
  const appel = async (empreinte: string, suite = '') => {
    const r = await GET(new Request(`http://console.exemple.test/images/${empreinte}${suite}`), { params: Promise.resolve({ empreinte }) });
    return { statut: r.status, entetes: Object.fromEntries(r.headers), corps: Buffer.from(await r.arrayBuffer()) };
  };

  it('sert l’image et la vignette avec les en-têtes prudents', async () => {
    const a = await ranger(1);
    creer({ versions: [version(a)] });
    comme('proprietaire');
    const image = await appel(a);
    expect(image.statut).toBe(200);
    expect(image.entetes).toMatchObject({
      'content-type': 'image/webp', 'cache-control': 'private, no-store',
      'x-content-type-options': 'nosniff', 'content-security-policy': "default-src 'none'",
    });
    expect(image.entetes['content-disposition']).toBeUndefined();
    expect((await appel(a, '?telecharger')).entetes['content-disposition']).toContain('attachment');
    expect((await appel(a, '?taille=vignette')).statut).toBe(200);
  });

  it('même « introuvable » : sans session, fiche « plus tard » pour l’assistant, inconnue', async () => {
    const cachee = await ranger(1);
    const vue = await ranger(2);
    creer({ niveau: 'plus_tard', versions: [version(cachee)] });
    creer({ niveau: 'eteint', versions: [version(vue)] });
    comme('assistant');
    const inconnue = await appel('0'.repeat(64));
    expect(await appel(cachee)).toEqual(inconnue);
    expect(await appel(cachee, '?taille=vignette')).toEqual(inconnue);
    expect(await appel(cachee, '?telecharger')).toEqual(inconnue);
    expect((await appel(vue)).statut).toBe(200);
    comme(null);
    expect(await appel(vue)).toEqual(inconnue);
    expect(await appel(cachee)).toEqual(inconnue);
    expect(inconnue.statut).toBe(404);
  });

  it('le lecteur ne voit que l’image validée d’un contenu exportable', async () => {
    const [sortie, attente, reserve] = [await ranger(1), await ranger(2), await ranger(3)];
    const { numero } = creer({ niveau: 'ouvert', versions: [version(sortie), version(attente, false, 2)] }).fiche;
    creer({ niveau: 'ouvert', versions: [version(reserve)] });
    allumer(numero);
    const lecture = m.lecture('lecteur');
    expect(lireImage(lecture, sortie, false)).not.toBeNull();
    expect(lireImage(lecture, attente, false)).toBeNull();
    expect(lireImage(lecture, reserve, false)).toBeNull();
  });
});

describe('export et import', () => {
  const proprio = () => m.demande('proprietaire');
  const importerDans = async (cible: Monde, contenu: Uint8Array, choix = {}) => {
    const images = await preparerImagesImport(cible.base, cible.demande('proprietaire'), contenu);
    const vu = apercuImport(cible.base, cible.demande('proprietaire'), contenu, choix, images);
    return { vu, fait: () => importer(cible.base, cible.demande('proprietaire'), contenu, choix, vu.empreinte, images) };
  };

  it('aller-retour : les images suivent, rien ne s’allume, et le même fichier ne change plus rien', async () => {
    const a = await ranger(1);
    const { numero } = creer({ niveau: 'ouvert', versions: [version(a)] }).fiche;
    allumer(numero);
    const complet = exporterComplet(m.base, proprio()).contenu;
    const lu = lireExportComplet(complet);
    expect(lu.ok && lu.valeur.images).toHaveLength(1);
    // Ici même : identique, rien à écrire.
    expect((await importerDans(m, complet)).vu.presentes[0]!.differences).toEqual([]);

    const autre = await monde();
    try {
      const premier = await importerDans(autre, complet);
      expect([premier.vu.images, premier.vu.erreurs]).toEqual([1, []]);
      premier.fait();
      const [f] = chargerToutesLesFiches(autre.base.db);
      expect(f!.allumee).toBe(false);
      const nouvelle = f!.versions[0]!.image!;
      expect(lireImage(autre.lecture('proprietaire'), nouvelle, true)).not.toBeNull();
      const second = await importerDans(autre, complet);
      expect([second.vu.images, second.vu.presentes[0]!.differences]).toEqual([0, []]);
    } finally {
      await autre.detruire();
    }
  });

  const forger = async (octets: Buffer) =>
    ecrireExportComplet({
      exporteLe: '2027-01-05T00:00:00.000Z', usages: [], journal: [], reglages: {},
      types: [{ code: 'photo', nom: 'Photo', prefixe: 'PHO', ordre: 6, actif: true }],
      fiches: [{ ...creerHorsBase(), versions: [version('c'.repeat(64))] }],
      images: [{ empreinte: 'c'.repeat(64), octets: new Uint8Array(octets) }],
    });
  const creerHorsBase = () => ({
    ...structuredClone(creer().fiche), numero: 'PHO-0900',
  });

  it('un PNG du fichier est réencodé, et la version pointe vers la nouvelle empreinte', async () => {
    const contenu = await forger(await png(9));
    const essai = await importerDans(m, contenu);
    expect(essai.vu.images).toBe(1);
    essai.fait();
    const image = lue('PHO-0900').fiche.versions[0]!.image!;
    expect(image).not.toBe('c'.repeat(64));
    expect((await sharp(lireImage(m.lecture('proprietaire'), image, false)!).metadata()).format).toBe('webp');
  });

  it('une image refusée du fichier est une erreur d’aperçu, et sa fiche n’arrive pas', async () => {
    const essai = await importerDans(m, await forger(Buffer.from('<svg/>')));
    expect(essai.vu.erreurs).toEqual([{ endroit: 'fiches[0].versions[0].image', message: FORMAT_REFUSE }]);
    expect(essai.vu.nouvelles).toEqual([]);
  });

  it('un ancien fichier sans images reste lu', async () => {
    const contenu = ecrireExportComplet({
      exporteLe: '2027-01-05T00:00:00.000Z', usages: [], journal: [], reglages: {},
      types: [{ code: 'photo', nom: 'Photo', prefixe: 'PHO', ordre: 6, actif: true }],
      fiches: [{ ...creerHorsBase(), versions: [version(null)] }],
    });
    const essai = await importerDans(m, contenu);
    expect([essai.vu.erreurs, essai.vu.images]).toEqual([[], 0]);
    essai.fait();
    expect(lue('PHO-0900').fiche.versions[0]!.image).toBeUndefined();
  });

  it('l’export public ne montre aucune image ni empreinte', async () => {
    const a = await ranger(1);
    const { numero } = creer({ niveau: 'ouvert', versions: [version(a)] }).fiche;
    allumer(numero);
    const texte = new TextDecoder().decode(exporterPublic(m.base, proprio(), undefined).contenu);
    expect(texte).toContain(numero);
    expect(texte).not.toContain(a);
    expect(texte.toLowerCase()).not.toContain('image');
  });
});

describe('base et restauration', () => {
  const PHRASE = 'une phrase inventée bien longue';

  it('une base d’avant la migration 003 est reprise telle quelle', async () => {
    const dossier = mkdtempSync(path.join(tmpdir(), 'images-'));
    try {
      const ancienne = await ouvrirBase({ dossier, migrations: lireMigrations().slice(0, 2), statutDe: null });
      ancienne.db.exec(`INSERT INTO fiches (id, numero, type, titre, resume, niveau, allumee, contenu_de_tiers,
        partagee_avec_assistant, revision, cree_le, modifie_le)
        VALUES (1, 'PHO-0001', 'photo', 'Ancienne', '', 'eteint', 0, 0, 0, 1, '2027-01-01T00:00:00.000Z', '2027-01-01T00:00:00.000Z');
        INSERT INTO versions VALUES (1, 1, 'Ancien texte.', '2027-01-01T00:00:00.000Z', 'camille', '2027-01-02T00:00:00.000Z', 'camille')`);
      ancienne.fermer();
      const nouvelle = await ouvrirBase({ dossier });
      try {
        const [f] = chargerToutesLesFiches(nouvelle.db);
        expect(f!.versions).toEqual([expect.objectContaining({ textePublic: 'Ancien texte.' })]);
        expect(f!.versions[0]).not.toHaveProperty('image');
      } finally {
        nouvelle.fermer();
      }
    } finally {
      rmSync(dossier, { recursive: true, force: true });
    }
  });

  it('copie chiffrée puis restauration : les images reviennent', async () => {
    const a = await ranger(1);
    const { numero } = creer({ versions: [version(a)] }).fiche;
    const proprio = m.demande('proprietaire');
    const copie = await creerCopie(m.base, proprio, { phrase: PHRASE, confirmation: PHRASE });
    // Une image ajoutée après la copie disparaît avec la restauration.
    const b = await ranger(2);
    comme('proprietaire');
    const vu = await preparerRestauration(m.base, proprio, { copie: copie.contenu, phrase: PHRASE });
    await restaurer(m.base, proprio, { jeton: vu.jeton, mot: 'RESTAURER' });
    expect(chargerToutesLesFiches(m.base.db)[0]!.versions[0]!.image).toBe(a);
    const images = m.base.db.prepare('SELECT empreinte FROM images').all();
    expect(images).toEqual([{ empreinte: a }]);
    expect(images).not.toContainEqual({ empreinte: b });
    expect(numero).toMatch(/^PHO-/);
  });

  it('restaure une copie d’AVANT la migration 003', async () => {
    const dossier = mkdtempSync(path.join(tmpdir(), 'images-'));
    try {
      const ancienne = await ouvrirBase({ dossier, migrations: lireMigrations().slice(0, 2), statutDe: null });
      ancienne.db.exec(`INSERT INTO comptes (id, identifiant, nom, role, mot_de_passe, cree_le)
        VALUES ('p', 'camille', 'Camille Exemple', 'proprietaire', 'x', '2027-01-01T00:00:00.000Z')`);
      await ancienne.db.backup(path.join(dossier, 'copie.sqlite'));
      ancienne.fermer();
      const { readFileSync } = await import('node:fs');
      const { chiffrer } = await import('@console/donnees');
      const copie = await chiffrer(readFileSync(path.join(dossier, 'copie.sqlite')), PHRASE);
      creer({ versions: [version(await ranger(1))] });
      const proprio = m.demande('proprietaire');
      const vu = await preparerRestauration(m.base, proprio, { copie, phrase: PHRASE });
      await restaurer(m.base, proprio, { jeton: vu.jeton, mot: 'RESTAURER' });
      expect(chargerToutesLesFiches(m.base.db)).toEqual([]);
      expect(m.base.db.prepare('SELECT count(*) AS n FROM images').get()).toEqual({ n: 0 });
    } finally {
      rmSync(dossier, { recursive: true, force: true });
    }
  });
});
