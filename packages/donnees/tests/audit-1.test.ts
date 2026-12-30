/** Défauts trouvés par l'audit 1. Chaque essai échouait avant sa correction. */
import { describe, expect, it } from 'vitest';
import { analyserImport, ecrireExportComplet, preparerImport, type Existant, type OptionsImport } from '../src';
import { HISTOIRE, MAINTENANT, donnees, fiche, octets, usage, version } from './aides';

const OPTIONS: OptionsImport = { maintenant: MAINTENANT, auteur: 'camille', typeParDefaut: 'histoire' };
const base = (sur: Partial<Existant> = {}): Existant => ({ fiches: [], types: [HISTOIRE], ...sur });
const v4 = (...elements: Record<string, unknown>[]) =>
  octets(JSON.stringify({ version: 4, elements: elements.map((e) => ({ niveau: 'eteint', titre: 'T', ...e })) }));

describe('rien ne se perd en silence', () => {
  it('dit combien d’usages ne sont pas repris', () => {
    const fichier = ecrireExportComplet(donnees({ fiches: [fiche({ titre: 'Autre', versions: [version()] })], usages: [usage()] }));
    const locale = fiche({ versions: [version()] });
    const avertis = (existant: Existant, remplacer: string[] = []) =>
      analyserImport(fichier, existant, { ...OPTIONS, remplacer }).avertissements.join(' ');
    expect(avertis(base({ fiches: [locale] }))).toMatch(/Usages non repris[^:]*: 1/);
    expect(avertis(base({ fiches: [locale] }), ['A-01'])).not.toMatch(/Usages non repris/);
    expect(avertis(base({ fiches: [locale], usages: [usage()] }))).not.toMatch(/Usages non repris/);
  });

  it('signale le « moment » d’une fiche déjà présente, qui n’est pas écrit', () => {
    const fichier = v4({ id: 'A-01', moment: 'Au printemps' });
    const ignores = (resume: string) =>
      preparerImport(fichier, base({ fiches: [fiche({ resume })] }), { ...OPTIONS, remplacer: ['A-01'] }).apercu.champsIgnores;
    expect(ignores('À garder')).toEqual([{ endroit: 'elements[0]', champ: 'moment', valeur: '"Moment : Au printemps"' }]);
    expect(ignores('Moment : Au printemps')).toEqual([]);
  });

  it('compte les champs ignorés au-delà de ceux qu’il liste', () => {
    const avertis = (n: number) => {
      const lus = Array.from({ length: n }, (_, i) => ({ id: `A-${i}`, surprise: 'x' }));
      const apercu = analyserImport(v4(...lus), base(), OPTIONS);
      expect(apercu.champsIgnores).toHaveLength(1000);
      return apercu.avertissements.join(' ');
    };
    expect(avertis(1200)).toMatch(/Champs ignorés en plus de la liste : 200/);
    expect(avertis(1000)).not.toMatch(/Champs ignorés/);
  });
});

it('une validation gardée s’applique à la version déjà présente, sans la doubler', () => {
  const validee = version({ valideeLe: MAINTENANT, valideePar: 'camille' });
  const fichier = ecrireExportComplet(donnees({ fiches: [fiche({ versions: [validee] })] }));
  const existant = base({ fiches: [fiche({ versions: [version()] })] });
  const versions = (garderValidations: boolean) =>
    preparerImport(fichier, existant, { ...OPTIONS, garderValidations, remplacer: ['A-01'] }).fiches[0]?.fiche.versions;
  expect(versions(true)).toEqual([validee]);
  expect(versions(false)).toBeUndefined();
});
