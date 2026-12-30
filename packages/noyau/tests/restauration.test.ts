import { describe, expect, it } from 'vitest';
import * as noyau from '../src/index';
import type { Fiche } from '../src/types';
import { MAINTENANT, allumee, fiche } from './aides';

const numeros = (actuelles: Fiche[], copiees: Fiche[]) =>
  noyau.aEteindreALaRestauration(actuelles, copiees, MAINTENANT).map((f) => f.numero);

const socle = allumee({ numero: 'S-1' });
const reponse = fiche({ numero: 'R-1' });
const base = allumee({ numero: 'F-1', dependances: ['S-1'], reponsesRequises: ['R-1'] });
const autour = [socle, reponse];

describe('restaurer : ne reste allumé que ce qui est allumé des deux côtés, à l’identique', () => {
  it('garde une fiche identique', () => {
    expect(numeros([...autour, base], [...autour, base])).toEqual([]);
  });

  it('éteint si elle est éteinte ou absente aujourd’hui', () => {
    expect(numeros([...autour, { ...base, allumee: false }], [...autour, base])).toEqual(['F-1']);
    expect(numeros(autour, [...autour, base])).toEqual(['F-1']);
  });

  it('n’annonce pas une fiche déjà éteinte dans la copie', () => {
    expect(numeros([...autour, base], [...autour, { ...base, allumee: false }])).toEqual([]);
  });

  const droits = { contenuDeTiers: true, titulaire: 'Studio Exemple', usagePermis: 'Site', piece: null, finLe: null };
  const ecarts: [string, Partial<Fiche>, Partial<Fiche>][] = [
    ['une date de fin de droits ajoutée depuis', { droits: { ...droits, finLe: '2099-01-01' } }, { droits }],
    ['une pièce de droits différente', { droits: { ...droits, piece: 'contrat 2' } }, { droits }],
    ['une dépendance ajoutée depuis', {}, { dependances: [] }],
    ['une réponse requise ajoutée depuis', {}, { reponsesRequises: [] }],
    ['un autre niveau', { niveau: 'eteint' }, { niveau: 'ouvert' }],
    ['une personne citée ajoutée depuis', { personnes: [{ nom: 'Camille Exemple', accordEcrit: true, piece: null }] }, {}],
    ['un accord retiré depuis', { personnes: [{ nom: 'Camille Exemple', accordEcrit: false, piece: null }] }, { personnes: [{ nom: 'Camille Exemple', accordEcrit: true, piece: null }] }],
    ['un titre public différent', { titrePublic: 'Nouveau' }, { titrePublic: 'Ancien' }],
    ['un autre support', { supports: ['site'] }, { supports: ['lettre'] }],
  ];
  it.each(ecarts)('éteint au moindre écart : %s', (_nom, ici, copie) => {
    expect(numeros([...autour, { ...base, ...ici }], [...autour, { ...base, ...copie }])).toEqual(['F-1']);
  });

  it('éteint si le texte validé a changé', () => {
    const autre = { ...base, versions: base.versions.map((v) => ({ ...v, textePublic: 'D’autres mots.' })) };
    expect(numeros([...autour, autre], [...autour, base])).toEqual(['F-1']);
  });

  it('ne regarde pas un texte en attente ni une note privée : ils ne sortent pas', () => {
    const attente = { ...base.versions[0]!, numero: 9, textePublic: 'Pas encore validé', valideeLe: null, valideePar: null };
    const ici = { ...base, resume: 'Une note', versions: [...base.versions, attente] };
    expect(numeros([...autour, ici], [...autour, base])).toEqual([]);
  });

  it('éteint une fiche retenue aujourd’hui que la copie ferait ressortir', () => {
    expect(numeros([socle, { ...reponse, archiveeLe: MAINTENANT }, base], [...autour, base])).toEqual(['F-1']);
  });
});
