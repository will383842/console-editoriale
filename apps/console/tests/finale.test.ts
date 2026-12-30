/** Relecture finale : étiquettes, usages, import par la console. */
import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import { apercuImport, importer } from '@/app/(prive)/donnees/serveur/import';
import { appliquer, versSaisie } from '@/app/(prive)/fiches/saisie';
import { fusionnerEtiquettes, listerEtiquettes, renommerEtiquette } from '@/app/(prive)/reglages/serveur/classement';
import { chargerToutesLesFiches, creerFiche, enregistrerFiche, lireFiche } from '../src/serveur/fiches';
import { ajouterUsage, marquerRetire } from '../src/serveur/usages';
import { monde, type Monde } from './outils';

let m: Monde;
beforeEach(async () => {
  m = await monde();
});
afterEach(() => m.detruire());

const creer = (sur: object = {}) =>
  m.faire('proprietaire', (e) => creerFiche(e, { type: 'video', titre: 'Essai', ...sur })).fiche;
const fiche = (numero: string) => lireFiche(m.lecture('proprietaire'), numero)!.fiche;
const proprio = () => m.demande('proprietaire');

describe('étiquettes : « Presse » et « presse » ne font qu’une', () => {
  it('dans une même saisie', () => {
    const f = creer();
    const saisie = { ...versSaisie(f), etiquettes: 'Presse, presse, Été, été' };
    expect(appliquer(f, saisie, versSaisie(f), 'camille', '2027-01-01T00:00:00.000Z').etiquettes).toEqual(['Presse', 'Été']);
  });

  it('d’une fiche à l’autre, avec ou sans accent', () => {
    creer({ etiquettes: ['Presse', 'Été'], supports: ['Écran'] });
    const { numero } = creer({ etiquettes: ['presse', 'été'], supports: ['écran'] });
    expect(fiche(numero)).toMatchObject({ etiquettes: ['Presse', 'Été'], supports: ['Écran'] });
    expect(listerEtiquettes(m.base.db).map((e) => [e.nom, e.fiches])).toEqual([['Presse', 2], ['Été', 2]]);
  });

  it('en renommant et en réunissant', () => {
    const { numero } = creer({ etiquettes: ['Été', 'Hiver'] });
    const id = (nom: string) => listerEtiquettes(m.base.db).find((e) => e.nom === nom)!.id;
    expect(() => renommerEtiquette(m.base, proprio(), { id: id('Hiver'), nom: 'été' })).toThrow('existe déjà');
    renommerEtiquette(m.base, proprio(), { id: id('Été'), nom: 'été' });
    fusionnerEtiquettes(m.base, proprio(), { source: id('Hiver'), cible: id('été') });
    expect(fiche(numero).etiquettes).toEqual(['été']);
  });
});

it('usage : la date de retrait ne précède pas la date de sortie', () => {
  const version = { numero: 1, textePublic: 'Mots.', creeeLe: '2027-01-01T00:00:00.000Z', creeePar: 'camille', valideeLe: null, valideePar: null };
  const { numero } = creer({ versions: [version] });
  const usage = m.faire('proprietaire', (e) =>
    ajouterUsage(e, { fiche: numero, versionNumero: 1, support: 'site', lien: null, texteExact: 'Mots.', sortiLe: '2027-02-10', tiersNonMaitrise: false }));
  expect(() => m.faire('proprietaire', (e) => marquerRetire(e, usage.id, '2027-02-09'))).toThrow('avant la date de sortie');
  m.faire('proprietaire', (e) => marquerRetire(e, usage.id, '2027-02-10'));
});

it('un import ne désarchive pas, et ne décale pas la suite des numéros', () => {
  const { numero } = creer();
  m.faire('proprietaire', (e) => {
    const lue = lireFiche(e, numero)!;
    enregistrerFiche(e, { ...lue.fiche, archiveeLe: '2027-01-01T00:00:00.000Z' }, lue.revision);
  });
  const csv = new TextEncoder().encode(`numero;type;titre\r\n${numero};video;Corrigé\r\nVID-999999999999999;video;Démesuré\r\n`);
  const choix = { remplacer: [numero] };
  const vu = apercuImport(m.base, proprio(), csv, choix);
  expect(vu.erreurs.map((e) => e.message).join()).toContain('trop grand');
  importer(m.base, proprio(), csv, choix, vu.empreinte);
  expect(fiche(numero)).toMatchObject({ titre: 'Corrigé', archiveeLe: '2027-01-01T00:00:00.000Z' });
  expect(chargerToutesLesFiches(m.base.db)).toHaveLength(1);
  expect(creer().numero).toBe('VID-0002');
});
