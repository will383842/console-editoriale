/** Relecture finale : ce qu'un import ne doit pas faire en silence. */
import type { Fiche } from '@console/noyau';
import { describe, expect, it } from 'vitest';
import { ecrireExportComplet, preparerImport, type Existant } from '../src';
import { HISTOIRE, MAINTENANT, donnees, fiche, octets, usage, version } from './aides';

const OPTIONS = { maintenant: MAINTENANT, auteur: 'camille', typeParDefaut: 'histoire' };
const base = (...fiches: Fiche[]): Existant => ({ fiches, types: [HISTOIRE] });
const complet = (fiches: Fiche[], sur: Parameters<typeof donnees>[0] = {}) => ecrireExportComplet(donnees({ fiches, ...sur }));

describe('fiche archivée', () => {
  const archivee = fiche({ archiveeLe: MAINTENANT });

  it('n’est pas désarchivée par un import, et l’aperçu le dit', () => {
    const r = preparerImport(complet([fiche({ titre: 'Nouveau titre' })]), base(archivee), { ...OPTIONS, remplacer: ['A-01'] });
    expect(r.fiches[0]!.fiche).toMatchObject({ titre: 'Nouveau titre', archiveeLe: MAINTENANT });
    expect(r.apercu.avertissements.join(' ')).toContain('Archivées ici, elles le restent : A-01.');
  });

  it('rien d’autre à changer : la fiche est identique', () => {
    const r = preparerImport(complet([fiche()]), base(archivee), { ...OPTIONS, remplacer: ['A-01'] });
    expect(r.fiches).toEqual([]);
    expect(r.apercu.presentes[0]!.differences).toEqual([]);
    expect(r.apercu.avertissements.join(' ')).toContain('Archivées ici, elles le restent : A-01.');
  });
});

describe('numéro démesuré', () => {
  it.each(['HIS-999999999999999', 'HIS-1000000', 'HIS-99999999999999999999'])('refuse %s, et le dit', (numero) => {
    const r = preparerImport(complet([fiche({ numero })]), base(), OPTIONS);
    expect(r.fiches).toEqual([]);
    expect(r.apercu.erreurs).toEqual([{ endroit: 'fiches[0]', message: `Le numéro « ${numero} » est trop grand : 999999 au plus.` }]);
  });

  it('accepte un numéro ordinaire, et une date hors de nos préfixes', () => {
    const r = preparerImport(complet([fiche({ numero: 'HIS-999999' }), fiche({ numero: 'NOTE-20270105' })]), base(), OPTIONS);
    expect(r.fiches).toHaveLength(2);
  });

  it('ne bloque pas une fiche déjà présente avec un tel numéro', () => {
    const vieille = fiche({ numero: 'HIS-20270105' });
    const r = preparerImport(complet([{ ...vieille, titre: 'Autre' }]), base(vieille), { ...OPTIONS, remplacer: ['HIS-20270105'] });
    expect(r.fiches).toHaveLength(1);
  });

  it('compte aussi les préfixes des types nouveaux du fichier', () => {
    const atelier = { code: 'atelier', nom: 'Atelier', prefixe: 'ATE', ordre: 20, actif: true };
    const r = preparerImport(complet([fiche({ numero: 'ATE-9999999', type: 'atelier' })], { types: [HISTOIRE, atelier] }), base(), OPTIONS);
    expect(r.fiches).toEqual([]);
  });
});

describe('étiquettes et supports', () => {
  it('« Presse » et « presse » ne font qu’une dans un tableau', () => {
    const csv = octets('numero;type;titre;etiquettes;supports\r\nA-01;histoire;Titre;Presse | presse | Été | été;Site|site\r\n');
    const r = preparerImport(csv, base(), OPTIONS);
    expect(r.apercu.erreurs).toEqual([]);
    expect(r.fiches[0]!.fiche).toMatchObject({ etiquettes: ['Presse', 'Été'], supports: ['Site'] });
  });

  it('garde l’écriture déjà connue : une autre majuscule n’est pas une différence', () => {
    const r = preparerImport(complet([fiche({ etiquettes: ['presse'] })]), base(fiche({ etiquettes: ['Presse'] })), OPTIONS);
    expect(r.apercu.presentes[0]!.differences).toEqual([]);
  });
});

describe('ce que l’écriture refuserait est dit dès l’aperçu', () => {
  it('usage retiré avant d’être sorti', () => {
    const fiches = [fiche({ versions: [version()] })];
    const usages = [usage({ sortiLe: '2027-01-06', retireLe: '2027-01-05' }), usage({ id: 'u-2', retireLe: '2027-01-06' })];
    const r = preparerImport(complet(fiches, { usages }), base(), OPTIONS);
    expect(r.usages.map((u) => u.id)).toEqual(['u-2']);
    expect(r.apercu.erreurs).toEqual([{ endroit: 'usages[0]', message: 'La date de retrait est avant la date de sortie.' }]);
  });

  it.each([
    ['code', { code: 'Atelier fictif' }],
    ['prefixe', { prefixe: 'at1' }],
  ])('type nouveau au %s mal formé', (champ, sur) => {
    const type = { code: 'atelier', nom: 'Atelier', prefixe: 'ATE', ordre: 20, actif: true, ...sur };
    const r = preparerImport(complet([fiche({ type: type.code })], { types: [type] }), base(), OPTIONS);
    expect(r.types).toEqual([]);
    expect(r.fiches).toEqual([]);
    expect(r.apercu.erreurs.map((e) => e.endroit)).toEqual([`types[0].${champ}`, 'fiches[0]']);
  });
});
