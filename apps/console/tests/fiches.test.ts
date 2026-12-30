import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import { Conflit, Interdit, Introuvable, SaisieInvalide } from '../src/serveur/erreurs';
import {
  chargerToutesLesFiches,
  compterEtiquettes,
  compterFiches,
  creerFiche,
  dernierAllumage,
  enregistrerFiche,
  lireFiche,
  listerFiches,
  type NouvelleFiche,
} from '../src/serveur/fiches';
import { lireJournal } from '../src/serveur/journal';
import { ajouterUsage, listerUsages, marquerRetire } from '../src/serveur/usages';
import { monde, type Monde } from './outils';

let m: Monde;
beforeEach(async () => {
  m = await monde();
});
afterEach(() => m.detruire());

const creer = (saisie: Partial<NouvelleFiche> = {}, role: 'proprietaire' | 'assistant' = 'proprietaire') =>
  m.faire(role, (e) => creerFiche(e, { type: 'video', titre: 'Atelier fictif', ...saisie }));
const version = (numero: number, textePublic = 'Camille Exemple dirige un atelier fictif.') => ({
  numero,
  textePublic,
  creeeLe: '2027-01-02T00:00:00.000Z',
  creeePar: 'camille',
  valideeLe: null,
  valideePar: null,
});

describe('numéros', () => {
  it('sont donnés dans l’ordre, par type', () => {
    expect(creer().fiche.numero).toBe('VID-0001');
    expect(creer().fiche.numero).toBe('VID-0002');
    expect(creer({ type: 'preuve' }).fiche.numero).toBe('PRV-0001');
  });

  it('ne sont jamais réutilisés, même après archivage', () => {
    const lue = creer();
    m.faire('proprietaire', (e) =>
      enregistrerFiche(e, { ...lue.fiche, archiveeLe: e.maintenant }, lue.revision),
    );
    expect(creer().fiche.numero).toBe('VID-0002');
  });

  it('résistent à la suppression et à la remise à zéro en SQL', () => {
    creer();
    creer();
    expect(() => m.base.db.exec("DELETE FROM fiches WHERE numero = 'VID-0002'")).toThrow();
    expect(() => m.base.db.exec('DELETE FROM compteurs')).toThrow();
    expect(() => m.base.db.exec('UPDATE compteurs SET dernier = 0')).toThrow();
    expect(() => m.base.db.exec("INSERT OR REPLACE INTO compteurs VALUES ('VID', 0)")).toThrow();
    expect(creer().fiche.numero).toBe('VID-0003');
  });

  it('ne sont pas consommés par une création annulée', () => {
    expect(() =>
      m.faire('proprietaire', (e) => {
        creerFiche(e, { type: 'video', titre: 'Annulée' });
        throw new Error('annulation');
      }),
    ).toThrow('annulation');
    expect(creer().fiche.numero).toBe('VID-0001');
  });

  it('importés sont gardés tels quels et ne sont pas redonnés', () => {
    expect(creer({ numero: 'A-01' }).fiche.numero).toBe('A-01');
    creer({ numero: 'VID-0007' });
    expect(creer().fiche.numero).toBe('VID-0008');
    expect(() => creer({ numero: 'A-01' })).toThrow(SaisieInvalide);
    expect(() => creer({ numero: 'B-01' }, 'assistant')).toThrow(Interdit);
  });
});

describe('enregistrement', () => {
  it('naît éteinte et garde toutes les rubriques', () => {
    const lue = creer({
      titrePublic: 'Titre montré',
      resume: 'Résumé',
      lien: 'https://exemple.test/a',
      publics: ['medias', 'dirigeants'],
      etiquettes: ['atelier', 'essai'],
      supports: ['site'],
      personnes: [{ nom: 'Camille Exemple', accordEcrit: true, piece: null }],
      droits: { contenuDeTiers: true, titulaire: 'Exemple', usagePermis: 'web', piece: null, finLe: '2028-01-01' },
      dependances: ['A-99'],
      versions: [version(1)],
      allumee: true,
    } as Partial<NouvelleFiche>);
    expect(lue.fiche).toMatchObject({ allumee: false, niveau: 'eteint', etiquettes: ['atelier', 'essai'], dependances: ['A-99'] });
    expect(lireFiche(m.lecture('proprietaire'), lue.fiche.numero)).toEqual(lue);
    expect(chargerToutesLesFiches(m.base.db)).toEqual([lue.fiche]);
  });

  it('refuse un lien qui n’est ni http ni https, et un champ inconnu', () => {
    for (const lien of ['javascript:alert(1)', 'data:text/html,x', 'ftp://exemple.test']) {
      expect(() => creer({ lien })).toThrow(SaisieInvalide);
    }
    expect(() => creer({ secret: 1 } as Partial<NouvelleFiche>)).toThrow(SaisieInvalide);
    expect(() => creer({ type: 'inconnu' })).toThrow(SaisieInvalide);
  });

  it('refuse d’écraser une version plus récente (concurrence)', () => {
    const lue = creer();
    const enregistrer = (titre: string) =>
      m.faire('proprietaire', (e) => enregistrerFiche(e, { ...lue.fiche, titre }, lue.revision));
    expect(enregistrer('Premier').revision).toBe(2);
    expect(() => enregistrer('Second')).toThrow(Conflit);
    expect(lireFiche(m.lecture('proprietaire'), lue.fiche.numero)!.fiche.titre).toBe('Premier');
  });

  it('fige une version validée, même en SQL direct', () => {
    const lue = creer({ versions: [version(1)] });
    const validee = { ...version(1), valideeLe: '2027-01-03T00:00:00.000Z', valideePar: 'camille' };
    const apres = m.faire('proprietaire', (e) => enregistrerFiche(e, { ...lue.fiche, versions: [validee] }, 1));
    const changer = () =>
      m.faire('proprietaire', (e) =>
        enregistrerFiche(e, { ...apres.fiche, versions: [{ ...validee, textePublic: 'Autre' }] }, apres.revision),
      );
    expect(changer).toThrow(SaisieInvalide);
    expect(() => m.faire('proprietaire', (e) => enregistrerFiche(e, { ...apres.fiche, versions: [] }, apres.revision))).toThrow(SaisieInvalide);
    expect(() => m.base.db.exec("UPDATE versions SET texte_public = 'x'")).toThrow();
    expect(() => m.base.db.exec('DELETE FROM versions')).toThrow();
  });

  it('note chaque allumage', () => {
    const lue = creer();
    expect(dernierAllumage(m.base.db)).toBeNull();
    const apres = m.faire('proprietaire', (e) =>
      enregistrerFiche(e, { ...lue.fiche, allumee: true, allumeeLe: e.maintenant }, 1),
    );
    expect(dernierAllumage(m.base.db)).toBe(apres.fiche.allumeeLe);
  });
});

describe('visibilité par rôle', () => {
  beforeEach(() => {
    creer({ titre: 'Ouverte fictive', niveau: 'ouvert', risque: 'risque secret', etiquettes: ['commun'], dependances: ['VID-0002', 'VID-0099'], reponsesRequises: ['VID-0002'] });
    creer({ titre: 'Cachée fictive', niveau: 'jamais', etiquettes: ['commun', 'cachee'] });
    creer({ titre: 'Plus tard fictive', niveau: 'plus_tard' });
    creer({ titre: 'Partagée fictive', niveau: 'jamais', risque: 'risque partagé', partageeAvecAssistant: true });
  });
  const numeros = (role: 'proprietaire' | 'assistant' | 'lecteur', options = {}) =>
    listerFiches(m.lecture(role), { tri: 'numero', ...options }).elements.map((l) => l.fiche.numero);

  it('dans la liste, le total, la recherche et les compteurs', () => {
    expect(numeros('proprietaire')).toHaveLength(4);
    expect(numeros('assistant')).toEqual(['VID-0001', 'VID-0004']);
    expect(listerFiches(m.lecture('assistant')).total).toBe(2);
    expect(numeros('assistant', { recherche: 'cachee' })).toEqual([]);
    expect(numeros('assistant', { niveau: 'jamais' })).toEqual(['VID-0004']);
    expect(numeros('lecteur')).toEqual([]);
    expect(compterEtiquettes(m.lecture('assistant'))).toEqual([{ nom: 'commun', nombre: 1 }]);
    // Les compteurs des pastilles ne trahissent pas ce qui est caché.
    const compter = (role: 'proprietaire' | 'assistant' | 'lecteur') =>
      compterFiches(m.lecture(role)).reduce((n, c) => n + c.nombre, 0);
    expect(compter('assistant')).toBe(numeros('assistant').length);
    expect(compter('proprietaire')).toBe(numeros('proprietaire').length);
    expect(compter('proprietaire')).toBeGreaterThan(compter('assistant'));
    expect(compter('lecteur')).toBe(0);
  });

  it('une fiche invisible répond comme une fiche absente', () => {
    expect(lireFiche(m.lecture('assistant'), 'VID-0002')).toBeNull();
    expect(lireFiche(m.lecture('assistant'), 'VID-0099')).toBeNull();
    expect(lireFiche(m.lecture('lecteur'), 'VID-0001')).toBeNull();
  });

  it('cache risques, réponses et dépendances invisibles à l’assistant', () => {
    const { fiche } = lireFiche(m.lecture('assistant'), 'VID-0001')!;
    expect(fiche).toMatchObject({ risque: null, reponsesRequises: [], dependances: [] });
    expect(lireFiche(m.lecture('assistant'), 'VID-0004')!.fiche.risque).toBe('risque partagé');
  });

  it('garde ce qui est caché quand l’assistant enregistre', () => {
    const lue = lireFiche(m.lecture('assistant'), 'VID-0001')!;
    m.faire('assistant', (e) => enregistrerFiche(e, { ...lue.fiche, titre: 'Retouchée', dependances: ['VID-0004'] }, lue.revision));
    expect(lireFiche(m.lecture('proprietaire'), 'VID-0001')!.fiche).toMatchObject({
      titre: 'Retouchée',
      risque: 'risque secret',
      reponsesRequises: ['VID-0002'],
      dependances: ['VID-0004', 'VID-0002', 'VID-0099'],
    });
  });

  it('refuse à l’assistant de viser une fiche cachée, avec la même réponse qu’une absente', () => {
    const essayer = (cible: string) => {
      try {
        creer({ dependances: [cible] }, 'assistant');
      } catch (e) {
        return (e as Error).message.replace(cible, '?');
      }
    };
    expect(essayer('VID-0002')).toBeDefined();
    expect(essayer('VID-0002')).toBe(essayer('VID-0098'));
  });

  it('empêche l’assistant d’enregistrer une fiche cachée', () => {
    const cachee = lireFiche(m.lecture('proprietaire'), 'VID-0002')!;
    expect(() => m.faire('assistant', (e) => enregistrerFiche(e, cachee.fiche, cachee.revision))).toThrow(Introuvable);
  });

  it('réserve au propriétaire le niveau, l’allumage, l’archive, le partage et la validation', () => {
    const lue = lireFiche(m.lecture('assistant'), 'VID-0001')!;
    const essais = [
      { niveau: 'ouvert' as const, allumee: true },
      { niveau: 'eteint' as const },
      { archiveeLe: '2027-01-03T00:00:00.000Z' },
      { partageeAvecAssistant: true },
      { versions: [{ ...version(1), valideeLe: '2027-01-03T00:00:00.000Z', valideePar: 'assistant' }] },
    ];
    for (const changement of essais) {
      expect(() => m.faire('assistant', (e) => enregistrerFiche(e, { ...lue.fiche, ...changement }, lue.revision))).toThrow(Interdit);
    }
    expect(() => creer({ versions: [{ ...version(1), valideeLe: '2027-01-03T00:00:00.000Z' }] }, 'assistant')).toThrow(Interdit);
    expect(creer({ niveau: 'jamais', partageeAvecAssistant: true }, 'assistant').fiche).toMatchObject({ niveau: 'eteint', partageeAvecAssistant: false });
  });

  it('empêche l’assistant de changer ce qui sort d’une fiche allumée', () => {
    const avant = lireFiche(m.lecture('proprietaire'), 'VID-0001')!;
    m.faire('proprietaire', (e) => enregistrerFiche(e, { ...avant.fiche, allumee: true, allumeeLe: e.maintenant }, avant.revision));
    const lue = lireFiche(m.lecture('assistant'), 'VID-0001')!;
    const essayer = (changement: object) => () =>
      m.faire('assistant', (e) => enregistrerFiche(e, { ...lue.fiche, ...changement }, lue.revision));
    expect(essayer({ titrePublic: 'Publié sans accord' })).toThrow(Interdit);
    expect(essayer({ lien: 'https://exemple.test/autre' })).toThrow(Interdit);
    expect(essayer({ versions: [version(1, 'Texte en attente')] })).not.toThrow();
  });

  it('interdit toute écriture au lecteur', () => {
    expect(() => m.faire('lecteur', (e) => creerFiche(e, { type: 'video', titre: 'x' }))).toThrow(Interdit);
  });
});

describe('liste', () => {
  it('cherche sans accents, filtre et pagine', () => {
    creer({ titre: 'Été à l’atelier', etiquettes: ['Énergie'], publics: ['medias'], versions: [version(1, 'Une conférence préparée')] });
    creer({ type: 'photo', titre: 'Autre' });
    const l = m.lecture('proprietaire');
    const titres = (o: object) => listerFiches(l, o).elements.map((x) => x.fiche.titre);
    expect(titres({ recherche: 'ete ateli' })).toEqual(['Été à l’atelier']);
    expect(titres({ recherche: 'CONFERENCE' })).toEqual(['Été à l’atelier']);
    expect(titres({ recherche: '"); DROP TABLE fiches; --' })).toEqual([]);
    expect(titres({ recherche: '***' })).toEqual([]);
    expect(titres({ type: 'photo' })).toEqual(['Autre']);
    expect(titres({ public: 'medias' })).toHaveLength(1);
    expect(titres({ etiquette: 'Énergie' })).toHaveLength(1);
    expect(listerFiches(l, { parPage: 1, page: 2, tri: 'numero' })).toMatchObject({ total: 2, pages: 2, page: 2 });
  });

  it('retire les archivées', () => {
    const lue = creer();
    m.faire('proprietaire', (e) => enregistrerFiche(e, { ...lue.fiche, archiveeLe: e.maintenant }, 1));
    expect(listerFiches(m.lecture('proprietaire')).total).toBe(0);
    expect(listerFiches(m.lecture('proprietaire'), { archivees: true }).total).toBe(1);
  });

  it('filtre par statut quand le calcul est branché', async () => {
    const autre = await monde({ statutDe: (f) => (f.allumee ? 'allume' : 'reserve') });
    autre.faire('proprietaire', (e) => creerFiche(e, { type: 'video', titre: 'x' }));
    expect(listerFiches(autre.lecture('proprietaire'), { statut: 'reserve' }).total).toBe(1);
    expect(listerFiches(autre.lecture('proprietaire'), { statut: 'allume' }).total).toBe(0);
    await autre.detruire();
  });
});

describe('usages', () => {
  const usage = (fiche: string) => ({
    fiche,
    versionNumero: 1,
    support: 'site',
    lien: null,
    texteExact: 'Texte fictif',
    sortiLe: '2027-01-05',
    tiersNonMaitrise: false,
  });

  it('suivent la visibilité de la fiche', () => {
    const cachee = creer({ niveau: 'jamais', versions: [version(1)] }).fiche.numero;
    const u = m.faire('proprietaire', (e) => ajouterUsage(e, usage(cachee)));
    expect(listerUsages(m.lecture('proprietaire')).total).toBe(1);
    expect(listerUsages(m.lecture('assistant')).total).toBe(0);
    expect(() => m.faire('assistant', (e) => ajouterUsage(e, usage(cachee)))).toThrow(Introuvable);
    expect(() => m.faire('assistant', (e) => marquerRetire(e, u.id, '2027-02-01'))).toThrow(Introuvable);
    m.faire('proprietaire', (e) => marquerRetire(e, u.id, '2027-02-01'));
    expect(listerUsages(m.lecture('proprietaire')).elements[0]!.retireLe).toBe('2027-02-01');
    expect(() => m.base.db.exec('DELETE FROM usages')).toThrow();
  });
});

describe('journal', () => {
  it('reçoit chaque écriture et ne peut être ni modifié ni supprimé', () => {
    creer();
    const lignes = lireJournal(m.lecture('proprietaire'), { cible: 'VID-0001' }).elements;
    expect(lignes).toMatchObject([{ auteur: 'camille', action: 'essai', details: { geste: 'creation' } }]);
    for (const sql of [
      "UPDATE journal SET action = 'x'",
      'DELETE FROM journal',
      `INSERT OR REPLACE INTO journal (id, le, auteur, action) VALUES (${lignes[0]!.id}, 'x', 'x', 'x')`,
    ]) {
      expect(() => m.base.db.exec(sql)).toThrow();
    }
  });

  it('ne montre à l’assistant que l’historique des fiches visibles, sans détails', () => {
    creer();
    creer({ niveau: 'jamais' });
    const a = m.lecture('assistant');
    expect(lireJournal(a).total).toBe(0);
    expect(lireJournal(a, { cible: 'VID-0002' }).total).toBe(0);
    expect(lireJournal(a, { cible: 'VID-0001' }).elements).toMatchObject([{ details: null }]);
  });
});
