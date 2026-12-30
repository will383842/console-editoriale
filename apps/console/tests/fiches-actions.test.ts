/** Lot 5 : chaque action, appelée directement, sur une vraie base temporaire. */
import { exportables, type Fiche, type Role } from '@console/noyau';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import * as actions from '../src/app/(prive)/fiches/actions';
import { contexte, reviendraientSiDesarchivee } from '../src/app/(prive)/fiches/regles';
import { versSaisie, type Saisie } from '../src/app/(prive)/fiches/saisie';
import {
  chargerToutesLesFiches, creerFiche, lireFiche, type FicheLue, type NouvelleFiche,
} from '../src/serveur/fiches';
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
const formulaire = (champs: Record<string, string | string[]>) => {
  const d = new FormData();
  for (const [nom, valeur] of Object.entries(champs)) for (const v of [valeur].flat()) d.append(nom, v);
  return d;
};
/** L'adresse de redirection (succès) ou l'état rendu (refus). */
async function appeler<E>(action: (a: object, d: FormData) => Promise<E>, champs: Record<string, string | string[]>) {
  try {
    return { etat: await action({}, formulaire(champs)) as E & actions.EtatFiche, vers: null };
  } catch (erreur) {
    const vers = /^REDIRECTION (.*)$/.exec((erreur as Error).message)?.[1];
    if (!vers) throw erreur;
    return { etat: null, vers };
  }
}

const version = (validee = true) => ({
  numero: 1,
  textePublic: 'Camille Exemple anime un atelier fictif.',
  creeeLe: '2027-01-02T00:00:00.000Z',
  creeePar: 'camille',
  valideeLe: validee ? '2027-01-03T00:00:00.000Z' : null,
  valideePar: validee ? 'camille' : null,
});
const creer = (saisie: Partial<NouvelleFiche> = {}): FicheLue =>
  m.faire('proprietaire', (e) => creerFiche(e, { type: 'video', titre: 'Atelier fictif', versions: [version()], ...saisie }));
const lue = (numero: string) => lireFiche(m.lecture('proprietaire'), numero)!;
const fiche = (numero: string): Fiche => lue(numero).fiche;
const cible = (numero: string, plus: Record<string, string> = {}) => ({
  numero,
  revision: String(lue(numero).revision),
  ...plus,
});
/** Le formulaire de modification tel que l'écran l'enverrait, avec des changements. */
function edition(numero: string, changements: Saisie, plus: Record<string, string> = {}) {
  const l = lue(numero);
  const avant = versSaisie(l.fiche);
  const { publics, contenuDeTiers, personnes, ...reste } = { ...avant, ...changements };
  const champs: Record<string, string | string[]> = {
    ...reste,
    publics: publics ? publics.split(',') : [],
    numero,
    revision: String(l.revision),
    avant: JSON.stringify(avant),
    ...plus,
  };
  if (contenuDeTiers) champs.contenuDeTiers = 'on';
  (JSON.parse(personnes) as { nom: string; accordEcrit: boolean }[]).forEach((p, i) => {
    champs[`personne.${i}.nom`] = p.nom;
    if (p.accordEcrit) champs[`personne.${i}.accord`] = 'on';
  });
  return champs;
}
const allumee = (saisie: Partial<NouvelleFiche> = {}) => {
  const { numero } = creer(saisie).fiche;
  m.base.db.prepare('UPDATE fiches SET allumee = 1 WHERE numero = ?').run(numero);
  return numero;
};
const journal = () => (m.base.db.prepare('SELECT count(*) AS n FROM journal').get() as { n: number }).n;

/** Toutes les actions, avec une demande que le propriétaire réussirait. */
const GESTES: [string, (numero: string) => [keyof typeof actions, Record<string, string | string[]>], Role[]][] = [
  ['ajouter', () => ['ajouterFiche', { type: 'video', titre: 'Nouvelle fiche fictive' }], ['proprietaire', 'assistant']],
  ['modifier', (n) => ['modifierFiche', edition(n, { resume: 'Autre résumé' })], ['proprietaire', 'assistant']],
  ['valider', (n) => ['validerMots', cible(n, { version: '1' })], ['proprietaire']],
  ['allumer', (n) => ['allumerFiche', cible(n)], ['proprietaire']],
  ['confirmer', (n) => ['confirmerUnePremiereFois', cible(n)], ['proprietaire']],
  ['éteindre', (n) => ['eteindreFiche', { numero: n }], ['proprietaire']],
  ['niveau', (n) => ['changerLeNiveau', cible(n, { niveau: 'ouvert' })], ['proprietaire']],
  ['rappel', (n) => ['programmerRappel', cible(n, { rappelLe: '2027-06-01' })], ['proprietaire', 'assistant']],
  ['reprendre', (n) => ['reprendreVersion', cible(n, { version: '1' })], ['proprietaire', 'assistant']],
  ['archiver', (n) => ['archiverFiche', cible(n)], ['proprietaire']],
  ['désarchiver', (n) => ['desarchiverFiche', cible(n)], ['proprietaire']],
  ['partager', (n) => ['partagerFiche', cible(n, { partager: 'oui' })], ['proprietaire']],
  ['lancer', (n) => ['lancerGroupe', { fiche: `${n}:${lue(n).revision}` }], ['proprietaire']],
];

describe('désarchiver', () => {
  it('rend la fiche aux listes, éteinte ; ce qu’elle retenait est annoncé avant', async () => {
    comme('proprietaire');
    const reponse = creer({ titre: 'Réponse' }).fiche.numero;
    const suivante = allumee({ titre: 'Suivante', reponsesRequises: [reponse] });
    const ctx = () => contexte(m.base.db, 'proprietaire', '2027-03-01T10:00:00.000Z');
    expect((await appeler(actions.archiverFiche, cible(reponse))).vers).toContain('archivee');
    expect(exportables(ctx().fiches, ctx().maintenant)).toEqual([]);
    expect(reviendraientSiDesarchivee(fiche(reponse), ctx())).toEqual([suivante]);
    expect((await appeler(actions.desarchiverFiche, cible(reponse))).vers).toContain('desarchivee');
    expect(fiche(reponse)).toMatchObject({ archiveeLe: null, allumee: false });
    expect(exportables(ctx().fiches, ctx().maintenant).map((f) => f.numero)).toEqual([suivante]);
  });
});

describe('rôles : chaque action appelée directement', () => {
  it('couvre toutes les actions', () => {
    const couvertes = GESTES.map(([, g]) => g.toString().match(/["'](\w+)["']/)![1]).sort();
    expect(couvertes).toEqual(Object.keys(actions).sort());
  });

  for (const [nom, geste, permis] of GESTES) {
    const refuses = ([null, 'lecteur', 'assistant', 'proprietaire'] as const).filter((r) => !r || !permis.includes(r));
    it(`${nom} : refusé à ${refuses.map((r) => r ?? 'personne').join(', ')}, et rien n’est écrit`, async () => {
      const { numero } = creer().fiche;
      for (const role of refuses) {
        comme('proprietaire');
        const [action, champs] = geste(numero);
        const avant = [chargerToutesLesFiches(m.base.db), journal()];
        comme(role);
        const r = await appeler(actions[action] as never, champs);
        expect(r.vers, `${role}`).toBeNull();
        expect((r.etat as actions.EtatGeste).message).toBeTruthy();
        expect([chargerToutesLesFiches(m.base.db), journal()]).toEqual(avant);
      }
    });
  }

  const SUR_UNE_FICHE = GESTES.filter(([nom, , permis]) => nom !== 'ajouter' && permis.includes('assistant'));
  for (const [nom, geste] of SUR_UNE_FICHE) {
    it(`${nom} : l’assistant ne touche pas une fiche qu’il ne voit pas`, async () => {
      for (const niveau of ['plus_tard', 'jamais'] as const) {
        const { numero } = creer({ niveau }).fiche;
        const [action, champs] = geste(numero);
        const avant = [fiche(numero), journal()];
        comme('assistant');
        const r = await appeler(actions[action] as never, champs);
        expect((r.etat as actions.EtatGeste).message).toBe('Cette fiche est introuvable.');
        expect([fiche(numero), journal()]).toEqual(avant);
      }
    });
  }

  it('une demande venue d’ailleurs est refusée', async () => {
    const { numero } = creer().fiche;
    comme('proprietaire');
    demande.origine = 'http://ailleurs.exemple.test';
    const r = await appeler(actions.allumerFiche, cible(numero));
    expect(r.etat!.message).toContain('ne vient pas de la console');
    expect(fiche(numero).allumee).toBe(false);
  });
});

describe('ajouter et modifier', () => {
  beforeEach(() => comme('proprietaire'));

  it('ajoute une fiche éteinte, avec son texte en attente', async () => {
    const r = await appeler(actions.ajouterFiche, {
      type: 'preuve', titre: 'Preuve fictive', texte: 'Ligne une.\r\nLigne deux.', etiquettes: 'essai, atelier',
      publics: ['medias'], 'personne.0.nom': 'Camille Exemple', 'personne.0.accord': 'on',
    });
    expect(r.vers).toBe('/fiches/PRV-0001?fait=ajoutee');
    expect(fiche('PRV-0001')).toMatchObject({
      allumee: false, niveau: 'eteint', etiquettes: ['essai', 'atelier'], publics: ['medias'],
      personnes: [{ nom: 'Camille Exemple', accordEcrit: true, piece: null }],
      versions: [{ numero: 1, textePublic: 'Ligne une.\nLigne deux.', valideeLe: null }],
    });
  });

  it('exige les droits d’un contenu de tiers, sans garder de numéro', async () => {
    const tiers = { type: 'photo', titre: 'Photo fictive', contenuDeTiers: 'on' };
    const r = await appeler(actions.ajouterFiche, tiers);
    expect(r.etat!.champs).toHaveProperty('titulaire');
    expect(chargerToutesLesFiches(m.base.db)).toEqual([]);
    const bon = await appeler(actions.ajouterFiche, { ...tiers, titulaire: 'Studio Exemple', usagePermis: 'Site' });
    expect(bon.vers).toContain('PHO-0001');
    const retire = await appeler(actions.modifierFiche, edition('PHO-0001', { titulaire: '' }));
    expect(retire.etat!.champs).toHaveProperty('titulaire');
    expect(fiche('PHO-0001').droits.titulaire).toBe('Studio Exemple');
  });

  it('signale le champ en faute', async () => {
    const r = await appeler(actions.ajouterFiche, { type: 'video', titre: 'X', lien: 'javascript:alert(1)', finLe: 'demain' });
    expect(Object.keys(r.etat!.champs!)).toEqual(expect.arrayContaining(['lien', 'finLe']));
  });

  it('une modification du texte crée une version en attente ; sans changement, aucune', async () => {
    const { numero } = creer().fiche;
    await appeler(actions.modifierFiche, edition(numero, { resume: 'Autre' }));
    expect(fiche(numero).versions).toHaveLength(1);
    await appeler(actions.modifierFiche, edition(numero, { texte: 'Nouveaux mots.' }));
    expect(fiche(numero).versions.map((v) => [v.numero, v.valideeLe === null])).toEqual([[1, false], [2, true]]);
  });

  it('conflit : rien n’est écrit, puis seules mes rubriques sont reportées', async () => {
    const { numero } = creer().fiche;
    const mien = edition(numero, { resume: 'Mon résumé', titre: 'Mon titre' });
    await appeler(actions.modifierFiche, edition(numero, { titre: 'Titre d’un autre', source: 'Source d’un autre' }));
    const r = await appeler(actions.modifierFiche, mien);
    expect(r.etat!.conflit).toEqual({
      revision: lue(numero).revision, autres: ['Titre de travail', 'Source'], communs: ['Titre de travail'],
    });
    expect(fiche(numero).resume).toBe('');
    const suite = await appeler(actions.modifierFiche, { ...mien, revision: String(r.etat!.conflit!.revision) });
    expect(suite.vers).toBeTruthy();
    expect(fiche(numero)).toMatchObject({ titre: 'Mon titre', resume: 'Mon résumé', source: 'Source d’un autre' });
  });

  it('fiche allumée : changer une rubrique publique demande confirmation', async () => {
    const numero = allumee();
    for (const changement of [{ titrePublic: 'Titre montré' }, { supports: 'site' }, { lien: 'https://exemple.test/a' }]) {
      const champs = edition(numero, changement);
      const r = await appeler(actions.modifierFiche, champs);
      expect(r.etat!.confirmer).toBe(true);
      expect(r.etat!.message).toContain('remplaceront tout de suite');
      expect(versSaisie(fiche(numero))).toMatchObject({ titrePublic: '', supports: '', lien: '' });
      expect((await appeler(actions.modifierFiche, { ...champs, confirme: 'oui' })).vers).toBeTruthy();
      await appeler(actions.modifierFiche, edition(numero, Object.fromEntries(Object.keys(changement).map((c) => [c, ''])), { confirme: 'oui' }));
    }
  });

  it('fiche allumée : ce qui ne sort pas passe sans confirmation', async () => {
    const numero = allumee();
    for (const changement of [{ resume: 'Autre' }, { texte: 'En attente.' }, { signal: 'Signal' }]) {
      expect((await appeler(actions.modifierFiche, edition(numero, changement))).vers).toBeTruthy();
    }
  });

  it('fiche allumée mais retenue : ce qui la ferait ressortir demande confirmation', async () => {
    const numero = allumee({ personnes: [{ nom: 'Camille Exemple', accordEcrit: false, piece: null }] });
    const r = await appeler(actions.modifierFiche, edition(numero, {
      personnes: JSON.stringify([{ nom: 'Camille Exemple', accordEcrit: true, piece: null }]),
    }));
    expect(r.etat!.confirmer).toBe(true);
  });

  it('l’assistant garde ce qu’il ne voit pas, et ne change rien de public sur une fiche allumée', async () => {
    const { numero } = creer({ risque: 'Risque inventé', reponsesRequises: ['A-01'] }).fiche;
    comme('assistant');
    const champs = edition(numero, { resume: 'Préparé' });
    delete champs.risque;
    delete champs.reponsesRequises;
    champs.avant = JSON.stringify(versSaisie(lireFiche(m.lecture('assistant'), numero)!.fiche));
    expect((await appeler(actions.modifierFiche, champs)).vers).toBeTruthy();
    expect(fiche(numero)).toMatchObject({ resume: 'Préparé', risque: 'Risque inventé', reponsesRequises: ['A-01'] });
    const lit = allumee();
    comme('assistant');
    const r = await appeler(actions.modifierFiche, edition(lit, { titrePublic: 'Non' }, { confirme: 'oui' }));
    expect(r.etat!.message).toContain('Seul le propriétaire');
    expect(fiche(lit).titrePublic).toBeNull();
  });

  it('refuse de modifier une fiche archivée', async () => {
    const { numero } = creer({ archiveeLe: '2027-01-04T00:00:00.000Z' }).fiche;
    const r = await appeler(actions.modifierFiche, edition(numero, { titre: 'Non' }));
    expect(r.etat!.message).toBe('Cette fiche est archivée.');
    expect((await appeler(actions.programmerRappel, cible(numero, { rappelLe: '2027-06-01' }))).vers).toBeNull();
  });
});

describe('gestes', () => {
  beforeEach(() => comme('proprietaire'));

  it('valide la version affichée ; sur une fiche allumée, seulement après confirmation', async () => {
    const { numero } = creer({ versions: [version(false)] }).fiche;
    const perime = cible(numero, { version: '1' });
    await appeler(actions.modifierFiche, edition(numero, { texte: 'Changé entre-temps.' }));
    expect((await appeler(actions.validerMots, perime)).vers).toBeNull();
    expect((await appeler(actions.validerMots, cible(numero, { version: '2' }))).vers).toBeTruthy();
    const lit = allumee({ versions: [version(false)] });
    const r = await appeler(actions.validerMots, cible(lit, { version: '1' }));
    expect(r.etat!.message).toContain('remplaceront tout de suite');
    expect(fiche(lit).versions[0]!.valideeLe).toBeNull();
    expect((await appeler(actions.validerMots, cible(lit, { version: '1', confirme: 'oui' }))).vers).toBeTruthy();
  });

  it('allume, et refuse avec les raisons du noyau ou sur une révision dépassée', async () => {
    const sansTexte = creer({ versions: [] }).fiche.numero;
    expect((await appeler(actions.allumerFiche, cible(sansTexte))).etat!.message).toContain('Aucune version');
    const { numero } = creer().fiche;
    const perime = cible(numero);
    await appeler(actions.modifierFiche, edition(numero, { titrePublic: 'Vu après coup' }));
    expect((await appeler(actions.allumerFiche, perime)).etat!.message).toContain('a changé');
    expect((await appeler(actions.allumerFiche, cible(numero))).vers).toBe(`/fiches/${numero}?fait=allumee`);
    expect((await appeler(actions.allumerFiche, cible(creer().fiche.numero))).etat!.message).toContain('14 jours');
  });

  it('« plus tard » : deux gestes, deux jours', async () => {
    const { numero } = creer({ niveau: 'plus_tard' }).fiche;
    expect((await appeler(actions.allumerFiche, cible(numero))).vers).toBeNull();
    expect((await appeler(actions.confirmerUnePremiereFois, cible(numero))).vers).toBeTruthy();
    expect((await appeler(actions.allumerFiche, cible(numero))).etat!.message).toContain('autre jour');
    m.base.db.prepare('UPDATE fiches SET premiere_confirmation_le = ?').run(new Date(Date.now() - 2 * 86_400_000).toISOString());
    expect((await appeler(actions.allumerFiche, cible(numero))).vers).toBeTruthy();
  });

  it('éteint même si la fiche a changé depuis l’affichage', async () => {
    const numero = allumee();
    expect((await appeler(actions.eteindreFiche, { numero, revision: '1' })).vers).toBeTruthy();
    expect(fiche(numero).allumee).toBe(false);
  });

  it('change le niveau d’un cran ; une fiche allumée s’éteint avant « plus tard »', async () => {
    const { numero } = creer().fiche;
    expect((await appeler(actions.changerLeNiveau, cible(numero, { niveau: 'jamais' }))).vers).toBeNull();
    expect((await appeler(actions.changerLeNiveau, cible(numero, { niveau: 'plus_tard' }))).vers).toBeTruthy();
    const lit = allumee();
    expect((await appeler(actions.changerLeNiveau, cible(lit, { niveau: 'plus_tard' }))).etat!.message).toContain('Éteignez');
  });

  it('programme un rappel sans rien allumer, et l’enlève', async () => {
    const { numero } = creer().fiche;
    await appeler(actions.programmerRappel, cible(numero, { rappelLe: '2020-01-01' }));
    expect(fiche(numero)).toMatchObject({ rappelLe: '2020-01-01', allumee: false });
    await appeler(actions.programmerRappel, cible(numero, { rappelLe: '' }));
    expect(fiche(numero).rappelLe).toBeNull();
  });

  it('reprend une ancienne version, à valider de nouveau', async () => {
    const { numero } = creer().fiche;
    await appeler(actions.modifierFiche, edition(numero, { texte: 'Deuxième.' }));
    await appeler(actions.reprendreVersion, cible(numero, { version: '1' }));
    expect(fiche(numero).versions.at(-1)).toMatchObject({ numero: 3, textePublic: version().textePublic, valideeLe: null });
  });

  it('archive une fiche éteinte, jamais une fiche allumée ; partage avec l’assistant', async () => {
    const lit = allumee();
    expect((await appeler(actions.archiverFiche, cible(lit))).etat!.message).toContain('Éteignez');
    const { numero } = creer({ niveau: 'plus_tard' }).fiche;
    await appeler(actions.partagerFiche, cible(numero, { partager: 'oui' }));
    expect(lireFiche(m.lecture('assistant'), numero)).not.toBeNull();
    await appeler(actions.archiverFiche, cible(numero));
    expect(fiche(numero).archiveeLe).not.toBeNull();
    expect(journal()).toBeGreaterThan(0);
  });
});

describe('lancement groupé', () => {
  beforeEach(() => comme('proprietaire'));
  const choix = (...numeros: string[]) => ({ fiche: numeros.map((n) => `${n}:${lue(n).revision}`) });

  it('allume tout, dépendances internes comprises, sous un même groupe', async () => {
    const a = creer().fiche.numero;
    const b = creer({ dependances: [a] }).fiche.numero;
    expect((await appeler(actions.lancerGroupe, choix(a, b))).vers).toBe('/bibliotheque?lancees=2');
    expect([fiche(a).allumee, fiche(b).allumee]).toEqual([true, true]);
    const groupes = m.base.db.prepare('SELECT DISTINCT groupe FROM allumages').all();
    expect(groupes).toHaveLength(1);
    expect(groupes[0]).not.toEqual({ groupe: null });
  });

  it('tout ou rien : une raison, ou une révision dépassée, et rien ne s’allume', async () => {
    const a = creer().fiche.numero;
    const b = creer({ versions: [] }).fiche.numero;
    expect((await appeler(actions.lancerGroupe, choix(a, b))).etat!.message).toContain(b);
    const c = creer().fiche.numero;
    const perime = choix(a, c);
    await appeler(actions.modifierFiche, edition(c, { resume: 'Changé' }));
    expect((await appeler(actions.lancerGroupe, perime)).etat!.message).toContain('a changé');
    expect(chargerToutesLesFiches(m.base.db).filter((f) => f.allumee)).toEqual([]);
  });
});
