import type { Fiche } from '@console/noyau';
import * as fc from 'fast-check';
import { describe, expect, it } from 'vitest';
import { analyserImport, exporterCsv, preparerImport, type OptionsImport } from '../src';
import { HISTOIRE, MAINTENANT, fiche, octets, requis, texteDe, version } from './aides';

const OPTIONS: OptionsImport = { maintenant: MAINTENANT, auteur: 'camille', typeParDefaut: 'histoire' };
const tout = { vue: (f: Fiche) => f };
const vide = { fiches: [], types: [HISTOIRE] };
const csv = (...lignes: string[]) => octets(lignes.join('\r\n'));

const complete = fiche({
  titre: 'Un ; titre "entre guillemets"\net à la ligne',
  titrePublic: 'Titre public',
  resume: 'Résumé',
  source: 'Source',
  auteur: 'Camille Exemple',
  dateEvenement: '2026-05-01',
  lien: 'https://exemple.test/a?b=1;c=2',
  droits: { contenuDeTiers: true, titulaire: 'T', usagePermis: 'U', piece: 'P', finLe: '2030-01-01' },
  personnes: [{ nom: 'Camille Exemple', accordEcrit: false, piece: null }],
  publics: ['medias', 'grand_public'],
  etiquettes: ['a|b', 'c\\d'],
  supports: ['site', 'presse'],
  niveau: 'plus_tard',
  signal: 'Signal',
  risque: 'Risque',
  rappelLe: '2027-02-01',
  versions: [version()],
});

describe('export CSV', () => {
  it('écrit en UTF-8 avec BOM, au point-virgule', () => {
    const sortie = exporterCsv([fiche()], tout);
    expect([...sortie.slice(0, 3)]).toEqual([0xef, 0xbb, 0xbf]);
    expect(texteDe(sortie).slice(1)).toMatch(/^"numero";"type";"titre";/);
  });

  it.each(['=1+1', '+33', '-2', '@SOMME(A1)', '\t=1', '\r=1', '  =1', '＝1'])(
    'neutralise la formule %j et la rend à l’import',
    (titre) => {
      const sortie = exporterCsv([fiche({ titre })], tout);
      expect(texteDe(sortie)).toContain(`"'${titre}"`);
      expect(preparerImport(sortie, vide, OPTIONS).fiches[0]!.fiche.titre).toBe(titre);
    },
  );

  it('ne montre que ce que la vue du rôle laisse voir', () => {
    const cachee = fiche({ numero: 'B-01', titre: 'Secret de réserve' });
    const vue = (f: Fiche) => (f.numero === 'B-01' ? null : { ...f, risque: null });
    const texte = texteDe(exporterCsv([fiche({ risque: 'Grave' }), cachee], { vue }));
    expect(texte).not.toContain('B-01');
    expect(texte).not.toContain('Secret de réserve');
    expect(texte).not.toContain('Grave');
  });

  it('refuse de sortir sans vue', () => {
    expect(() => exporterCsv([fiche()], {} as never)).toThrow();
  });
});

describe('import CSV', () => {
  it('rend la même fiche après un aller-retour', () => {
    const r = preparerImport(exporterCsv([complete], tout), vide, OPTIONS);
    expect(r.apercu.erreurs).toEqual([]);
    expect(r.fiches[0]!.fiche).toEqual(complete);
    expect(analyserImport(exporterCsv([complete], tout), { fiches: [complete], types: [HISTOIRE] }, OPTIONS).presentes[0]!.differences).toEqual([]);
  });

  it('rend titres et étiquettes quels qu’ils soient (propriété)', async () => {
    const libre = requis.map((t) => t.trim()).filter((t) => !t.includes('\u0000'));
    await fc.assert(
      fc.property(libre, fc.uniqueArray(libre, { maxLength: 3, selector: (t) => t.toLowerCase() }), (titre, etiquettes) => {
        const f = fiche({ titre, etiquettes });
        expect(preparerImport(exporterCsv([f], tout), vide, OPTIONS).fiches[0]!.fiche).toEqual(f);
      }),
    );
  });

  it('accepte un fichier écrit à la main', () => {
    const r = preparerImport(csv('numero;titre;texte_public', 'A-01;Mon titre;Mon texte', ''), vide, OPTIONS);
    expect(r.apercu.format).toBe('csv');
    expect(r.fiches[0]!.fiche).toMatchObject({ type: 'histoire', niveau: 'eteint', allumee: false, titre: 'Mon titre' });
  });

  it('une case vide n’efface rien', () => {
    const r = preparerImport(csv('numero;titre;risque', 'A-01;Nouveau;'), { fiches: [complete], types: [HISTOIRE] }, {
      ...OPTIONS,
      remplacer: ['A-01'],
    });
    expect(r.fiches[0]!.fiche).toMatchObject({ titre: 'Nouveau', risque: 'Risque' });
  });

  it('signale une colonne inconnue', () => {
    const apercu = analyserImport(csv('numero;titre;allumee', 'A-01;T;oui'), vide, OPTIONS);
    expect(apercu.champsIgnores).toContainEqual({ endroit: 'ligne 1', champ: 'allumee', valeur: '' });
    expect(preparerImport(csv('numero;titre;allumee', 'A-01;T;oui'), vide, OPTIONS).fiches[0]!.fiche.allumee).toBe(false);
  });

  it.each([
    ['guillemet jamais fermé', ['numero;titre', 'A-01;"oups'], 'ligne 2'],
    ['trop de cases', ['numero;titre', 'A-01;a;b'], 'ligne 2'],
    ['colonne en double', ['numero;titre;titre', 'A-01;a;b'], 'ligne 1'],
    ['colonne numero absente', ['titre', 'a'], 'ligne 1'],
    ['numéro vide', ['numero;titre', ';a'], 'ligne 2, numero'],
    ['lien dangereux', ['numero;titre;lien', 'A-01;a;javascript:alert(1)'], 'ligne 2, lien'],
    ['oui ou non', ['numero;titre;contenu_de_tiers', 'A-01;a;peut-être'], 'ligne 2, contenu_de_tiers'],
  ])('refuse avec son endroit : %s', (_nom, lignes, attendu) => {
    const apercu = analyserImport(csv(...lignes), vide, OPTIONS);
    expect(apercu.erreurs[0]!.endroit).toBe(attendu);
    expect(preparerImport(csv(...lignes), vide, OPTIONS).fiches).toEqual([]);
  });

  it('ignore une colonne __proto__ sans rien polluer', () => {
    preparerImport(csv('numero;titre;__proto__', 'A-01;a;x'), vide, OPTIONS);
    expect(({} as { x?: unknown }).x).toBeUndefined();
  });
});
