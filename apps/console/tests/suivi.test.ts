import type { Fiche, Role, Version } from '@console/noyau';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { ajouter, ajouterLien, retirer } from '../src/app/(prive)/usages/actions';
import { lireAujourdhui, lireSorties, supportsConnus } from '../src/app/(prive)/usages/lecture';
import { publie } from '../src/app/(prive)/sorties/actions';
import { apercuPublic, propositions, texteACopier } from '../src/app/(prive)/sorties/lecture';
import { creerFiche, enregistrerFiche, type NouvelleFiche } from '../src/serveur/fiches';
import { listerUsages } from '../src/serveur/usages';
import { monde, type Monde } from './outils';

// Les actions sont appelées telles quelles : seul le lien avec Next est remplacé.
const contexte = vi.hoisted(() => ({ role: 'proprietaire', monde: null as unknown }));
vi.mock('next/navigation', () => ({
  redirect: (adresse: string) => {
    throw new Error(`REDIRECTION ${adresse}`);
  },
}));
vi.mock('@/serveur/next', async () => {
  const { executer } = await import('../src/serveur/executer');
  return {
    executerAction: async (action: Parameters<typeof executer>[2], fn: Parameters<typeof executer>[3]) => {
      const m = contexte.monde as Monde;
      return executer(m.base, m.demande(contexte.role as Role), action, fn);
    },
  };
});

let m: Monde;
beforeEach(async () => {
  m = await monde();
  contexte.monde = m;
  contexte.role = 'proprietaire';
});
afterEach(() => m.detruire());

const MAINTENANT = '2027-03-10T09:00:00.000Z';
const validee = (textePublic: string): Version => ({
  numero: 1,
  textePublic,
  creeeLe: '2027-01-02T00:00:00.000Z',
  creeePar: 'camille',
  valideeLe: '2027-01-03T00:00:00.000Z',
  valideePar: 'camille',
});
const enAttente = (numero: number): Version => ({ ...validee('Brouillon inventé.'), numero, valideeLe: null, valideePar: null });

function creer(titre: string, saisie: Partial<NouvelleFiche> = {}, allumee = false): Fiche {
  return m.faire('proprietaire', (e) => {
    const lue = creerFiche(e, { type: 'video', titre, niveau: 'ouvert', versions: [validee(`Texte de ${titre}.`)], ...saisie });
    if (!allumee) return lue.fiche;
    return enregistrerFiche(e, { ...lue.fiche, allumee: true, allumeeLe: '2027-03-01T10:00:00.000Z' }, lue.revision).fiche;
  });
}

const formulaire = (champs: Record<string, string>) => {
  const f = new FormData();
  for (const [n, v] of Object.entries(champs)) f.set(n, v);
  return f;
};
const noms = (lignes: { titre: string }[]) => lignes.map((l) => l.titre);
const usages = () => listerUsages(m.lecture('proprietaire'), { parPage: 100 }).elements;

describe('Aujourd’hui', () => {
  beforeEach(() => {
    creer('Allumée', {}, true);
    creer('À valider', { versions: [enAttente(1)] });
    creer('Rappel dépassé', { rappelLe: '2027-03-01' });
    creer('Rappel du jour', { rappelLe: '2027-03-10' });
    creer('Rappel demain', { rappelLe: '2027-03-11' });
    const droits = (finLe: string) => ({ contenuDeTiers: false, titulaire: null, usagePermis: null, piece: null, finLe });
    creer('Droits à 60 jours', { droits: droits('2027-05-09') });
    creer('Droits à 61 jours', { droits: droits('2027-05-10') });
    creer('Retenue', { droits: droits('2027-03-09') }, true);
    creer('Cachée', { niveau: 'plus_tard', versions: [enAttente(1)], rappelLe: '2027-03-10' });
  });

  it('range chaque fiche à sa place', () => {
    const a = lireAujourdhui(m.lecture('proprietaire'), MAINTENANT);
    expect(noms(a.allumees)).toEqual(['Allumée']);
    expect(noms(a.retenues)).toEqual(['Retenue']);
    expect(a.retenues[0]!.raisons).toEqual(['Les droits ont expiré.']);
    expect(noms(a.aValider)).toEqual(['À valider', 'Cachée']);
    expect(noms(a.rappels)).toEqual(['Rappel dépassé', 'Rappel du jour', 'Cachée']);
    expect(a.rappels[0]).toMatchObject({ passe: true, le: '2027-03-01' });
    expect(noms(a.droits)).toEqual(['Retenue', 'Droits à 60 jours']);
    // 14 jours après le dernier allumage, noté par la base à l'heure réelle.
    expect(a.prochainAllumage >= '2027-03-10').toBe(true);
  });

  it('ne compte pour l’assistant que ce qu’il voit', () => {
    const a = lireAujourdhui(m.lecture('assistant'), MAINTENANT);
    expect(noms(a.aValider)).toEqual(['À valider']);
    expect(noms(a.rappels)).toEqual(['Rappel dépassé', 'Rappel du jour']);
  });

  it('propose le texte à écrire : d’abord celui qu’une fiche prête attend', () => {
    const lire = (role: Role = 'proprietaire') => lireAujourdhui(m.lecture(role), MAINTENANT).aEcrire;
    expect(lire()).toBeNull();
    creer('Jamais', { niveau: 'jamais', versions: [] });
    expect(lire()).toBeNull();
    const plusTard = creer('Plus tard', { niveau: 'plus_tard', versions: [] });
    expect(lire()).toMatchObject({ titre: 'Plus tard', attenduePar: null });
    // L'assistant ne voit pas les fiches « plus tard ».
    expect(lire('assistant')).toBeNull();
    creer('Ouverte', { versions: [] });
    expect(lire()).toMatchObject({ titre: 'Ouverte', attenduePar: null });
    creer('Prête', { dependances: [plusTard.numero] });
    expect(lire()).toMatchObject({ titre: 'Plus tard', attenduePar: 'Prête' });
  });

  it('signale une fiche éteinte encore en ligne', async () => {
    const f = creer('Éteinte en ligne');
    await expect(ajouter({}, formulaire({ fiche: f.numero, support: 'site', sortiLe: '2026-01-01' }))).rejects.toThrow('REDIRECTION');
    expect(noms(lireAujourdhui(m.lecture('proprietaire'), MAINTENANT).eteintesEnLigne)).toEqual(['Éteinte en ligne']);
  });
});

describe('Où c’est sorti', () => {
  const saisie = (fiche: string, plus: Record<string, string> = {}) =>
    formulaire({ fiche, support: 'Blog exemple', sortiLe: '2026-01-05', lien: 'https://exemple.test/a', ...plus });

  it('note une sortie avec le texte validé, et « tiers, non maîtrisé »', async () => {
    const f = creer('Atelier', { versions: [validee('Le texte validé.'), enAttente(2)] });
    await expect(ajouter({}, saisie(f.numero, { tiersNonMaitrise: 'on' }))).rejects.toThrow('REDIRECTION /usages');
    expect(usages()).toMatchObject([{ texteExact: 'Le texte validé.', versionNumero: 1, tiersNonMaitrise: true }]);
  });

  it('refuse le lecteur', async () => {
    const f = creer('Atelier');
    contexte.role = 'lecteur';
    expect((await ajouter({}, saisie(f.numero))).message).toMatch(/droit/);
    expect((await ajouterLien({}, formulaire({ id: 'x', lien: 'https://exemple.test' }))).message).toMatch(/droit/);
    await expect(retirer(formulaire({ id: 'x' }))).rejects.toThrow('note=echec');
    expect(usages()).toHaveLength(0);
  });

  it('répond à l’assistant, sur une fiche cachée, comme sur une fiche absente', async () => {
    const cachee = creer('Cachée', { niveau: 'jamais' });
    contexte.role = 'assistant';
    const a = await ajouter({}, saisie(cachee.numero));
    const b = await ajouter({}, saisie('VID-9999'));
    expect(a.message).toBe(`La fiche ${cachee.numero} est introuvable.`);
    expect(b.message).toBe('La fiche VID-9999 est introuvable.');
    expect(usages()).toHaveLength(0);
  });

  it('refuse un lien qui n’est pas une adresse web, une date future, une fiche sans texte', async () => {
    const f = creer('Atelier');
    const vide = creer('Vide', { versions: [] });
    expect((await ajouter({}, saisie(f.numero, { lien: 'javascript:alert(1)' }))).champs).toHaveProperty('lien');
    expect((await ajouter({}, saisie(f.numero, { sortiLe: '2999-01-01' }))).champs).toHaveProperty('sortiLe');
    expect((await ajouter({}, saisie(vide.numero))).message).toMatch(/pas encore de texte/);
    expect(usages()).toHaveLength(0);
  });

  it('ajoute un lien manquant, marque comme retiré, et lève l’alerte', async () => {
    const f = creer('Atelier');
    await expect(ajouter({}, saisie(f.numero, { lien: '' }))).rejects.toThrow('REDIRECTION');
    const { id } = usages()[0]!;
    await expect(ajouterLien({}, formulaire({ id, lien: 'https://exemple.test/b' }))).rejects.toThrow('note=lien');
    expect((await ajouterLien({}, formulaire({ id, lien: 'https://exemple.test/c' }))).message).toMatch(/déjà un lien/);
    expect(lireSorties(m.lecture('proprietaire'), MAINTENANT, { vue: 'support' })).toMatchObject({
      lignes: [{ aRetirer: 'eteinte', lien: 'https://exemple.test/b' }],
      alertes: [{ numero: f.numero }],
    });
    contexte.role = 'assistant';
    await expect(retirer(formulaire({ id }))).rejects.toThrow('note=retire');
    const apres = lireSorties(m.lecture('assistant'), MAINTENANT, { vue: 'fiche' });
    expect(apres.alertes).toEqual([]);
    expect(apres.lignes[0]!.retireLe).not.toBeNull();
    const journal = m.base.db.prepare("SELECT action FROM journal WHERE action LIKE 'usage.%' ORDER BY id").all();
    expect(journal).toEqual([{ action: 'usage.ajouter' }, { action: 'usage.lien' }, { action: 'usage.retirer' }]);
  });

  it('cache à l’assistant les sorties des fiches qu’il ne voit pas', async () => {
    const f = creer('Cachée', { niveau: 'jamais' });
    await expect(ajouter({}, saisie(f.numero))).rejects.toThrow('REDIRECTION');
    const vu = lireSorties(m.lecture('assistant'), MAINTENANT, { vue: 'support' });
    expect(vu).toMatchObject({ total: 0, lignes: [], alertes: [] });
    expect(supportsConnus(m.lecture('assistant'))).not.toContain('Blog exemple');
    expect(supportsConnus(m.lecture('proprietaire'))).toContain('Blog exemple');
  });
});

describe('Préparer une sortie', () => {
  const demande = (f: Fiche, plus: Record<string, string> = {}) =>
    formulaire({
      fiche: f.numero, support: 'site', versionNumero: '1', sortiLe: '2026-01-05', lien: '',
      texte: `Texte de ${f.titre}.\r\n\r\nhttps://exemple.test/video`, ...plus,
    });
  const atelier = () => creer('Atelier', { lien: 'https://exemple.test/video' }, true);

  it('ne propose que ce qui peut sortir, et l’assistant que ce qu’il voit', () => {
    creer('Allumée', {}, true);
    creer('Éteinte');
    creer('Cachée allumée', { niveau: 'plus_tard' }, true);
    const titres = (role: Role) => propositions(m.lecture(role), MAINTENANT, 'site').map((p) => p.titre);
    expect(titres('proprietaire')).toEqual(['Allumée', 'Cachée allumée']);
    expect(titres('assistant')).toEqual(['Allumée']);
  });

  it('montre au lecteur l’export public, sans titre de travail', () => {
    creer('Titre de travail', { titrePublic: 'Titre public' }, true);
    creer('Éteinte');
    const vu = apercuPublic(m.lecture('lecteur'), MAINTENANT);
    expect(vu).toHaveLength(1);
    expect(JSON.stringify(vu)).not.toContain('"Titre de travail"');
  });

  it('note « C’est publié » avec le texte exact copié', async () => {
    const f = atelier();
    contexte.role = 'assistant';
    await expect(publie({}, demande(f))).rejects.toThrow('REDIRECTION /sorties?support=site&note=ok');
    const [p] = propositions(m.lecture('proprietaire'), MAINTENANT, 'site');
    expect(usages()).toMatchObject([{ texteExact: texteACopier(p!.element), versionNumero: 1, support: 'site', sortiLe: '2026-01-05' }]);
    expect(p!.dejaLe).toBe('2026-01-05');
    expect((await publie({}, demande(f))).message).toBe('Cette sortie est déjà notée.');
  });

  it('refuse si le texte a changé, si la fiche s’est éteinte, ou au lecteur', async () => {
    const f = atelier();
    const eteinte = creer('Éteinte');
    expect((await publie({}, demande(f, { texte: 'Autre chose.' }))).message).toMatch(/a changé/);
    expect((await publie({}, demande(f, { versionNumero: '2' }))).message).toMatch(/a changé/);
    expect((await publie({}, demande(eteinte, { texte: 'Texte de Éteinte.' }))).message).toMatch(/a changé/);
    contexte.role = 'lecteur';
    expect((await publie({}, demande(f))).message).toMatch(/droit/);
    expect(usages()).toHaveLength(0);
  });
});
