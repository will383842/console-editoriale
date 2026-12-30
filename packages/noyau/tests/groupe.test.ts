import { describe, expect, it } from 'vitest';
import { allumerGroupe, blocagesGroupe } from '../src/index';
import { MAINTENANT, allumee, codes, contexte, enAttente, fiche, geler, reussi } from './aides';

const a = fiche({ numero: 'A', dependances: ['B'] });
const b = fiche({ numero: 'B', dependances: ['C'] });
const c = fiche({ numero: 'C', dependances: ['A'] });

describe('lancement groupé', () => {
  it('compte les dépendances internes comme allumées, même en cycle', () => {
    const lot = geler([a, b, c]);
    const r = reussi(allumerGroupe(lot, contexte({ fiches: lot })));
    expect(r.map((f) => [f.numero, f.allumee, f.allumeeLe])).toEqual([
      ['A', true, MAINTENANT], ['B', true, MAINTENANT], ['C', true, MAINTENANT],
    ]);
  });

  it('passe tout ou rien', () => {
    const mauvaise = fiche({ numero: 'D', versions: [enAttente(1)] });
    const r = allumerGroupe([fiche({ numero: 'E' }), mauvaise], contexte());
    expect(r.ok).toBe(false);
    if (r.ok) return;
    expect(r.blocages).toEqual([expect.objectContaining({ code: 'mots_non_valides', fiches: ['D'] })]);
    expect(r.blocages[0]?.message.startsWith('D : ')).toBe(true);
  });

  it('rend les raisons de toutes les fiches', () => {
    const r = allumerGroupe([fiche({ numero: 'D', niveau: 'jamais' }), allumee({ numero: 'E' }), fiche({ numero: 'F', dependances: ['Z'] })], contexte());
    expect(codes(r)).toEqual(['niveau_jamais', 'deja_allumee', 'dependance_eteinte']);
  });

  it('lève la cadence, et elle seule', () => {
    const ctx = contexte({ dernierAllumage: MAINTENANT });
    expect(allumerGroupe([fiche({ numero: 'D' }), fiche({ numero: 'E' })], ctx).ok).toBe(true);
    const r = allumerGroupe([fiche({ numero: 'D' }), fiche({ numero: 'E', niveau: 'plus_tard' })], ctx);
    expect(codes(r)).toEqual(['premiere_confirmation']);
  });

  it('un « groupe » d’une seule fiche ne lève pas la cadence', () => {
    const d = fiche({ numero: 'D' });
    const ctx = contexte({ dernierAllumage: MAINTENANT });
    expect(codes(allumerGroupe([d], ctx))).toEqual(['cadence']);
    expect(codes(allumerGroupe([d, d], ctx))).toEqual(['cadence']);
    expect(reussi(allumerGroupe([d, d], contexte()))).toHaveLength(1);
  });

  it('est réservé au propriétaire', () => {
    expect(codes(allumerGroupe([a, b, c], contexte({ role: 'assistant' })))).toEqual(['role_insuffisant']);
    expect(codes(allumerGroupe([], contexte({ role: 'assistant' })))).toEqual(['role_insuffisant']);
    expect(blocagesGroupe([a, b, c], contexte())).toEqual([]);
  });
});
