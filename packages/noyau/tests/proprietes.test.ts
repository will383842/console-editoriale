import * as fc from 'fast-check';
import { describe, expect, it } from 'vitest';
import {
  NIVEAUX, ROLES, allumer, allumerGroupe, archiver, changerNiveau, confirmerPlusTard, construireExport, eteindre,
  modifierTexte, revenirA, schemaExportPublic, validerVersion, versionValidee,
} from '../src/index';
import type { ContexteAllumage, Fiche, Resultat } from '../src/index';
import { fiche, geler } from './aides';

const NUMEROS = ['A', 'B', 'C'] as const;
const numero = fc.constantFrom(...NUMEROS);
const action = fc.record({
  genre: fc.constantFrom(
    'modifier', 'revenir', 'valider', 'niveau', 'confirmer', 'allumer', 'groupe', 'eteindre', 'archiver',
    'dependance', 'reponse', 'droits', 'personne',
  ),
  cible: numero,
  autre: numero,
  groupe: fc.subarray([...NUMEROS]),
  role: fc.oneof({ weight: 5, arbitrary: fc.constant('proprietaire' as const) }, { weight: 1, arbitrary: fc.constantFrom(...ROLES) }),
  niveau: fc.constantFrom(...NIVEAUX),
  version: fc.integer({ min: 1, max: 4 }),
  jours: fc.integer({ min: 0, max: 20 }),
  oui: fc.boolean(),
});
const depart = fc.tuple(...NUMEROS.map((n) =>
  fc.record({ niveau: fc.constantFrom(...NIVEAUX), dependances: fc.subarray([...NUMEROS]) })
    .map((c) => fiche({ numero: n, ...c, versions: [] })),
));

describe('propriétés', () => {
  it('aucune suite d’actions n’exporte une fiche non validée, éteinte, archivée ou « jamais »', () => {
    fc.assert(
      fc.property(depart, fc.array(action, { maxLength: 60 }), (initiales, actions) => {
        const base = new Map<string, Fiche>(initiales.map((f) => [f.numero, geler(f)]));
        let temps = Date.parse('2027-01-01T09:00:00.000Z');
        let dernierAllumage: string | null = null;
        for (const a of actions) {
          temps += a.jours * 86_400_000;
          const maintenant = new Date(temps).toISOString();
          const f = base.get(a.cible)!;
          const ctx: ContexteAllumage = { role: a.role, maintenant, fiches: [...base.values()], dernierAllumage };
          const garder = (r: Resultat<Fiche>) => {
            if (r.ok) base.set(r.valeur.numero, geler(r.valeur));
            return r.ok;
          };
          switch (a.genre) {
            case 'modifier': garder(modifierTexte(f, `Texte ${a.version}`, 'Camille Exemple', maintenant)); break;
            case 'revenir': garder(revenirA(f, a.version, 'Camille Exemple', maintenant)); break;
            case 'valider': garder(validerVersion(f, f.versions.length || 1, a.role, 'Camille Exemple', maintenant)); break;
            case 'niveau': garder(changerNiveau(f, a.niveau, a.role)); break;
            case 'confirmer': garder(confirmerPlusTard(f, ctx)); break;
            case 'allumer': if (garder(allumer(f, ctx))) dernierAllumage = maintenant; break;
            case 'groupe': {
              const r = allumerGroupe(a.groupe.map((n) => base.get(n)!), ctx);
              if (r.ok) { r.valeur.forEach((g) => base.set(g.numero, geler(g))); dernierAllumage = maintenant; }
              break;
            }
            case 'eteindre': garder(eteindre(f, ctx)); break;
            case 'archiver': garder(archiver(f, ctx)); break;
            case 'dependance': base.set(f.numero, geler({ ...f, dependances: a.oui ? [a.autre] : [] })); break;
            case 'reponse': base.set(f.numero, geler({ ...f, reponsesRequises: a.oui ? [a.autre] : [] })); break;
            case 'droits': base.set(f.numero, geler({ ...f, droits: { ...f.droits, finLe: a.oui ? '2027-02-01' : null } })); break;
            case 'personne': base.set(f.numero, geler({ ...f, personnes: a.oui ? [{ nom: 'Camille Exemple', accordEcrit: false, piece: null }] : [] })); break;
          }
          const sortie = construireExport([...base.values()], maintenant);
          schemaExportPublic.parse(sortie);
          const sortis = new Set(sortie.elements.map((e) => e.numero));
          for (const e of sortie.elements) {
            const g = base.get(e.numero)!;
            expect(g.allumee).toBe(true);
            expect(g.archiveeLe).toBeNull();
            expect(g.niveau).not.toBe('jamais');
            expect(versionValidee(g)).not.toBeNull();
            expect(e.texte).toBe(versionValidee(g)!.textePublic);
            expect(g.personnes.every((p) => p.accordEcrit)).toBe(true);
            expect(g.droits.finLe === null || g.droits.finLe >= maintenant.slice(0, 10)).toBe(true);
            expect(g.dependances.every((d) => sortis.has(d))).toBe(true);
          }
        }
      }),
      { numRuns: 400 },
    );
  });

  it('les actions réussissent assez souvent pour que la propriété soit utile', () => {
    const lot = NUMEROS.map((n) => fiche({ numero: n }));
    const ctx: ContexteAllumage = { role: 'proprietaire', maintenant: '2027-01-05T09:00:00.000Z', fiches: lot, dernierAllumage: null };
    const r = allumerGroupe(lot, ctx);
    expect(r.ok && construireExport(r.valeur, ctx.maintenant).elements).toHaveLength(3);
  });
});
