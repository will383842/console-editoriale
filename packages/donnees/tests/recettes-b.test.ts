/** Recettes B : un fichier mal formé se refuse avec des phrases françaises, sans mot technique. */
import { describe, expect, it } from 'vitest';
import { lireExportComplet, preparerImport } from '../src';

const octets = (t: string) => new TextEncoder().encode(t);
const ANGLAIS = /Invalid|expected|received|Unrecognized|Too (big|small)/i;
const options = { maintenant: '2027-01-05T10:00:00.000Z', auteur: 'camille', typeParDefaut: 'video' };
const existant = { fiches: [], types: [{ code: 'video', nom: 'Vidéo', prefixe: 'VID', ordre: 1, actif: true }] };

describe('messages d’un fichier mal formé', () => {
  it('export complet', () => {
    const lu = lireExportComplet(octets('{"format":"export-complet","version":1,"fiches":"non","types":[{"ordre":"x"}],"de_trop":1}'));
    expect(lu.ok).toBe(false);
    if (lu.ok) return;
    for (const e of lu.erreurs) expect(e.message).not.toMatch(ANGLAIS);
  });

  it('tableau : un niveau ou un public mal écrit dit ce qui est attendu', () => {
    const { apercu } = preparerImport(octets('numero;titre;niveau;publics\r\nA-1;x;ouvrt;tous\r\n'), existant, options);
    expect(apercu.erreurs.length).toBeGreaterThan(0);
    for (const e of apercu.erreurs) expect(e.message).not.toMatch(ANGLAIS);
    expect(apercu.erreurs.map((e) => e.message).join(' ')).toContain('ouvert');
  });
});
