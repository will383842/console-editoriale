/** Défauts trouvés par l'audit 1. Chaque essai échouait avant sa correction. */
import { describe, expect, it } from 'vitest';
import { blocagesAllumage } from '../src/index';
import { codes, contexte, enAttente, fiche } from './aides';

const cachee = fiche({ numero: 'X', niveau: 'jamais', versions: [enAttente(1)] });
const vusParAssistant = (f: ReturnType<typeof fiche>) =>
  codes({ ok: false, blocages: blocagesAllumage(f, contexte({ role: 'assistant', fiches: [f, cachee] })) });

describe('raisons montrées à l’assistant', () => {
  it('ne trahissent pas une dépendance cachée ou absente', () => {
    expect(vusParAssistant(fiche({ dependances: ['X'] }))).toEqual(['role_insuffisant']);
    expect(vusParAssistant(fiche({ dependances: ['ABSENTE'] }))).toEqual(['role_insuffisant']);
  });

  it('ne trahissent pas les réponses requises d’une fiche non partagée', () => {
    const visible = fiche({ numero: 'R', versions: [enAttente(1)] });
    const f = fiche({ reponsesRequises: ['R'] });
    const lire = (g: typeof f) =>
      blocagesAllumage(g, contexte({ role: 'assistant', fiches: [g, visible] })).map((b) => b.code);
    expect(lire(f)).toEqual(['role_insuffisant']);
    expect(lire({ ...f, partageeAvecAssistant: true })).toEqual(['role_insuffisant', 'reponse_manquante']);
  });
});
