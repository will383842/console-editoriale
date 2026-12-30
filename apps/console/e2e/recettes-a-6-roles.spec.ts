/**
 * Recettes A, scénario 6 : assistant, lecteur et visiteur sans compte.
 * Chaque écran, chaque adresse devinée, et chaque action appelée directement.
 */
import { existsSync, readFileSync, readdirSync } from 'node:fs';
import path from 'node:path';
import type { Page } from '@playwright/test';
import { APPLICATION } from './chemins';
import {
  ACTIONS, MOT_DE_PASSE, appeler, expect, jour, lireBase, photo, preparer, regarder, test, type Envoi, type Jetons,
} from './recettes-a-outils';

test.use({ fiches: 0 });
test.describe.configure({ timeout: 120_000 });

interface Cas {
  lancee: string; jamais: string; aConfirmer: string; socle: string; enAttente: string; partagee: string; prete: string;
  groupeUne: string; groupeDeux: string; aManier: string; dependantCache: string;
  usageCache: string; usageSansLien: string; usageARetirer: string; session: number; atelier: number; essai: number;
}

const PRIVEES = [
  '/', '/bibliotheque', '/bibliotheque/ajouter', '/bibliotheque/lancer', '/usages', '/usages?vue=fiche', '/sorties',
  '/sorties?support=site', '/donnees', '/donnees/importer', '/donnees/restaurer', '/reglages', '/reglages/comptes',
  '/reglages/etiquettes', '/reglages/sessions', '/reglages/types', '/composants',
];
const fiches = (c: Cas) =>
  [c.lancee, c.jamais, c.aConfirmer, c.socle, c.enAttente, c.partagee, c.prete, 'PRV-9999'].flatMap((n) => [
    `/fiches/${n}`, `/fiches/${n}/modifier`,
  ]);

/** Pages ouvertes à chaque rôle. Tout le reste doit répondre « introuvable ». */
const ouvertes = (role: 'assistant' | 'lecteur', c: Cas) =>
  role === 'lecteur'
    // « / » renvoie le lecteur vers « Sorties ».
    ? ['/', '/sorties', '/sorties?support=site', '/reglages']
    : [
        '/', '/bibliotheque', '/bibliotheque/ajouter', '/usages', '/usages?vue=fiche', '/sorties', '/sorties?support=site', '/reglages',
        ...[c.socle, c.enAttente, c.partagee, c.prete].flatMap((n) => [`/fiches/${n}`, `/fiches/${n}/modifier`]),
      ];

const cachesDe = (c: Cas) => [c.lancee, c.jamais, c.aConfirmer, c.dependantCache];

async function visiter(page: Page, role: 'assistant' | 'lecteur', c: Cas) {
  const permises = ouvertes(role, c);
  for (const chemin of [...PRIVEES, ...fiches(c)]) {
    const reponse = await page.goto(chemin);
    const attendu = permises.includes(chemin) ? 200 : 404;
    expect.soft(reponse!.status(), `${role} ${chemin}`).toBe(attendu);
    if (role === 'lecteur' && chemin === '/') expect(page.url()).toMatch(/\/sorties$/);
    const html = await page.content();
    if (role === 'assistant') {
      expect.soft(html.match(/ZZCACHE\w*/g), `${role} ${chemin}`).toBeNull();
      // Le numéro d'une fiche cachée n'apparaît nulle part, sauf s'il vient de l'adresse tapée.
      for (const n of cachesDe(c)) if (!chemin.includes(n)) expect.soft(html.includes(n), `${role} ${chemin} ${n}`).toBe(false);
    } else {
      // Le lecteur voit ce qui est public : la fiche allumée, et rien de la réserve.
      expect.soft(html.match(/ZZCACHE(TITRE|RESUME|SOURCE|SIGNAL|RISQUE|ETIQUETTE)/g), `${role} ${chemin}`).toBeNull();
      expect.soft(html, `${role} ${chemin}`).not.toContain('Visible en attente');
    }
  }
}

test('chaque écran et chaque adresse devinée', async ({ page, context, serveur, entrerComme }) => {
  const c = (await preparer(serveur.dossier, 'roles')) as Cas;

  await entrerComme('assistant');
  await visiter(page, 'assistant', c);
  for (const chemin of ['/', '/bibliotheque', '/usages', '/sorties', `/fiches/${c.socle}`, `/fiches/${c.enAttente}`]) {
    await page.goto(chemin);
    await regarder(page, `recettes-a-assistant${chemin.replaceAll('/', '-') || '-accueil'}`);
  }
  // Aucune recherche ni aucun filtre ne les fait sortir, et le compte reste le sien.
  for (const q of ['ZZCACHETITRE', 'ZZCACHETEXTE', 'ZZCACHERESUME', c.jamais]) {
    await page.goto(`/bibliotheque?q=${q}`);
    await expect(page.getByRole('heading', { name: 'Rien ne correspond' })).toBeVisible();
  }
  for (const filtre of ['niveau=jamais', 'etiquette=ZZCACHEETIQUETTE']) {
    await page.goto(`/bibliotheque?${filtre}`);
    await expect(page.getByRole('heading', { name: 'Rien ne correspond' })).toBeVisible();
  }
  const visibles = lireBase(serveur.dossier, (db) =>
    db.prepare("SELECT count(*) FROM fiches WHERE niveau IN ('ouvert','eteint') OR partagee_avec_assistant = 1").pluck().get(),
  );
  await page.goto('/bibliotheque');
  await expect(page.getByText(`${visibles} fiches`, { exact: true })).toBeVisible();

  await entrerComme('lecteur');
  await visiter(page, 'lecteur', c);
  for (const chemin of ['/sorties', '/reglages']) {
    await page.goto(chemin);
    await regarder(page, `recettes-a-lecteur${chemin.replace('/', '-')}`);
  }
  await page.goto(`/fiches/${c.socle}`);
  await regarder(page, 'recettes-a-lecteur-introuvable');

  await context.clearCookies();
  for (const chemin of [...PRIVEES, ...fiches(c)]) {
    const reponse = await page.goto(chemin);
    // La vitrine des composants n'existe pas en production, pour personne.
    if (chemin === '/composants') expect.soft(reponse!.status(), chemin).toBe(404);
    else expect.soft(page.url(), chemin).toMatch(/\/connexion$/);
  }
  await page.goto('/invitation/jeton-devine');
  await expect(page.getByRole('heading', { name: 'Ce lien ne sert plus' })).toBeVisible();
});

test('une fiche cachée répond exactement comme une fiche absente', async ({ serveur }) => {
  const c = (await preparer(serveur.dossier, 'roles')) as Cas;
  for (const role of ['assistant', 'lecteur'] as const) {
    const voir = async (numero: string, suite = '', entetes: Record<string, string> = {}) => {
      const r = await fetch(`${serveur.adresse}/fiches/${numero}${suite}`, {
        headers: { Cookie: `session=${serveur.jetons![role]}`, ...entetes },
      });
      const texte = (await r.text())
        .replaceAll(numero, 'NUMERO')
        .replace(/nonce(=|\\?":\\?")[^"\\\s]+/g, 'nonce')
        .replace(/[0-9a-f]{8}-[0-9a-f-]{27}|[A-Za-z0-9+/]{48}={0,2}/g, 'X');
      return { statut: r.status, taille: texte.length };
    };
    for (const suite of ['', '/modifier']) {
      for (const numero of [c.lancee, c.jamais]) {
        expect(await voir(numero, suite), `${role} ${numero}${suite}`).toEqual(await voir('ZZZ-9999'.slice(8 - numero.length), suite));
      }
    }
  }
});

/** Qui a le droit : « proprietaire » seul, « equipe » (avec l'assistant) ou « tous » les comptes. */
type Droit = 'proprietaire' | 'equipe' | 'tous';
interface Essai {
  nom: string;
  droit: Droit;
  envoi: Envoi;
}

/** Actions ouvertes sans rôle : connexion et premier démarrage (scénario 1), les autres à la fin. */
const SANS_ROLE = ['connexion', 'premierDemarrage', 'deconnexion', 'accepter'];
const EXEMPLE = path.join(APPLICATION, '../../docs/exemples/activation-v4.json');

test('chaque action appelée directement : refusée sans le droit, acceptée avec', async ({ serveur, isMobile }) => {
  test.skip(isMobile, 'Aucun écran ici : une seule fois suffit.');
  const c = (await preparer(serveur.dossier, 'roles')) as Cas;
  const jetons = serveur.jetons as Jetons;
  const rev = (numero: string) =>
    String(lireBase(serveur.dossier, (db) => db.prepare('SELECT revision FROM fiches WHERE numero = ?').pluck().get(numero)));
  const cible = (numero: string) => ({ numero, revision: rev(numero) });
  const faits = new Set<string>();

  /**
   * D'abord ceux qui n'ont pas le droit : rien ne doit bouger. Puis quelqu'un qui l'a :
   * l'appel doit passer, sinon le refus ne prouvait rien.
   */
  async function essayer({ nom, droit, envoi }: Essai, verifier?: (texte: string) => void) {
    faits.add(nom);
    const interdits: (string | null)[] = [null];
    if (droit !== 'tous') interdits.push(jetons.lecteur);
    if (droit === 'proprietaire') interdits.push(jetons.assistant);
    const avant = photo(serveur.dossier);
    for (const jeton of interdits) {
      const r = await appeler(serveur, jeton, nom, envoi);
      expect(r.texte, nom).not.toContain('ZZCACHE');
      expect(photo(serveur.dossier), `${nom} a écrit sans droit`).toBe(avant);
    }
    // Un autre site, même avec la session du propriétaire.
    await appeler(serveur, jetons.proprietaire, nom, envoi, 'https://ailleurs.exemple.test');
    expect(photo(serveur.dossier), `${nom} a écrit depuis un autre site`).toBe(avant);

    const permis = droit === 'proprietaire' ? jetons.proprietaire : droit === 'equipe' ? jetons.assistant : jetons.lecteur;
    const r = await appeler(serveur, permis, nom, envoi);
    if (verifier) verifier(r.texte);
    else expect(photo(serveur.dossier), `${nom} n’a rien fait avec le droit : ${r.texte.slice(0, 600)}`).not.toBe(avant);
    return r;
  }
  const contient = (mot: string) => (texte: string) => expect(texte).toContain(mot);

  // ——— Fiches.
  await essayer({ nom: 'ajouterFiche', droit: 'equipe', envoi: { avant: { type: 'preuve', titre: 'Par appel direct' } } });
  await essayer({ nom: 'modifierFiche', droit: 'equipe', envoi: { avant: { ...cible(c.aManier), avant: '{}', resume: 'Changé' } } });
  await essayer({ nom: 'programmerRappel', droit: 'equipe', envoi: { avant: { ...cible(c.aManier), rappelLe: jour(3) } } });
  await essayer({ nom: 'reprendreVersion', droit: 'equipe', envoi: { avant: { ...cible(c.enAttente), version: '1' } } });
  await essayer({ nom: 'validerMots', droit: 'proprietaire', envoi: { avant: { ...cible(c.enAttente), version: '3' } } });
  await essayer({ nom: 'changerLeNiveau', droit: 'proprietaire', envoi: { avant: { ...cible(c.aManier), niveau: 'ouvert' } } });
  await essayer({ nom: 'partagerFiche', droit: 'proprietaire', envoi: { avant: { ...cible(c.aManier), partager: 'oui' } } });
  await essayer({ nom: 'confirmerUnePremiereFois', droit: 'proprietaire', envoi: { avant: cible(c.aConfirmer) } });
  await essayer({ nom: 'allumerFiche', droit: 'proprietaire', envoi: { avant: cible(c.prete) } });
  await essayer({ nom: 'eteindreFiche', droit: 'proprietaire', envoi: { avant: { numero: c.prete } } });
  await essayer({
    nom: 'lancerGroupe', droit: 'proprietaire',
    envoi: { avant: { fiche: [c.groupeUne, c.groupeDeux].map((n) => `${n}:${rev(n)}`) } },
  });
  await essayer({ nom: 'archiverFiche', droit: 'proprietaire', envoi: { avant: cible(c.aManier) } });
  await essayer({ nom: 'desarchiverFiche', droit: 'proprietaire', envoi: { avant: cible(c.aManier) } });

  // ——— Sorties et usages.
  await essayer({ nom: 'ajouter', droit: 'equipe', envoi: { avant: { fiche: c.socle, support: 'lettre', lien: '', sortiLe: jour() } } });
  await essayer({ nom: 'ajouterLien', droit: 'equipe', envoi: { avant: { id: c.usageSansLien, lien: 'https://exemple.test/lien' } } });
  await essayer({ nom: 'retirer', droit: 'equipe', envoi: { seul: { id: c.usageARetirer } } });
  await essayer({
    nom: 'publie', droit: 'equipe',
    envoi: { avant: { fiche: c.socle, support: 'affiche', versionNumero: '1', texte: 'Texte de Socle allumé.', lien: '', sortiLe: jour() } },
  });

  // ——— Réglages.
  for (const [nom, envoi] of [
    ['ajouterUnType', { avant: { nom: 'Dossier', lettres: 'DOS' } }],
    ['changerType', { avant: { code: 'photo', nom: 'Image' } }],
    ['renommer', { avant: { id: String(c.atelier), nom: 'forge' } }],
    ['reunir', { avant: { source: String(c.essai), cible: String(c.atelier) } }],
    ['invitation', { avant: { identifiant: 'nouveau', nom: 'Nouvelle Personne', role: 'lecteur' } }],
    ['retirerInvitation', { avant: { id: 'inv' } }],
    ['fermerSession', { avant: { id: String(c.session) } }],
    ['role', { avant: { id: 'autre', role: 'lecteur' } }],
    ['activation', { avant: { id: 'autre', actif: 'non' } }],
  ] as [string, Envoi][]) {
    await essayer({ nom, droit: 'proprietaire', envoi });
  }

  // ——— Données.
  for (const voulu of ['tout', 'tableau', 'public']) {
    await essayer({ nom: 'telechargement', droit: 'proprietaire', envoi: { valeurs: [voulu] } }, contient('succes'));
  }
  const phrase = 'une phrase de coffre inventée';
  await essayer({ nom: 'copie', droit: 'proprietaire', envoi: { seul: { phrase, confirmation: phrase } } });
  const fichier = () =>
    new Blob([JSON.stringify({ format: 'activation-v4', contenus: [] })], { type: 'application/json' });
  await essayer({ nom: 'voirImport', droit: 'proprietaire', envoi: { seul: { fichier: fichier() } } }, (t) =>
    expect(t).toMatch(/donnees|erreur/),
  );
  // Un import : l'aperçu donne une empreinte, que seul le propriétaire obtient.
  const exemple = () => new Blob([readFileSync(EXEMPLE)], { type: 'application/json' });
  const importation = () => ({ fichier: exemple(), typeParDefaut: 'preuve' });
  const apercu = await appeler(serveur, jetons.proprietaire, 'voirImport', { seul: importation() });
  const empreinte = /"empreinte":"([0-9a-f]{64})"/.exec(apercu.texte)?.[1];
  expect(empreinte, apercu.texte.slice(0, 600)).toBeTruthy();
  await essayer(
    { nom: 'voirImport', droit: 'proprietaire', envoi: { seul: importation() } },
    contient('"empreinte"'),
  );
  await essayer({ nom: 'faireImport', droit: 'proprietaire', envoi: { seul: { ...importation(), empreinte: empreinte! } } });

  // ——— Son propre compte : ouvert aux trois rôles, fermé à un visiteur.
  const nouveau = 'une autre phrase inventée';
  await essayer({ nom: 'preparerFacteur', droit: 'tous', envoi: { valeurs: [] } });
  await essayer({ nom: 'activerFacteur', droit: 'tous', envoi: { avant: { code: '000000' } } }, contient('Ce code n’est pas le bon'));
  await essayer({ nom: 'retirerFacteur', droit: 'tous', envoi: { avant: { motDePasse: MOT_DE_PASSE } } });
  await essayer({ nom: 'motDePasse', droit: 'tous', envoi: { avant: { ancien: MOT_DE_PASSE, nouveau, confirmation: nouveau } } });
  await essayer({ nom: 'fermerSessions', droit: 'proprietaire', envoi: { valeurs: [] } });

  // ——— Restauration. Ses effets sont d'abord sur le disque : on les regarde aussi.
  const sauvegarde = readdirSync(path.join(serveur.dossier, 'sauvegardes')).filter((n) => n.endsWith('.sqlite')).sort()[0]!;
  const preparations = () => {
    const dossier = path.join(serveur.dossier, 'restauration');
    return existsSync(dossier) ? readdirSync(dossier).sort() : [];
  };
  const jetonDe = (texte: string) => /"jeton":"([0-9a-f]{32})"/.exec(texte)?.[1];
  // Le mot de passe de l'assistant a changé, pas sa session : les refus restent de vrais refus de rôle.
  const refusRestauration = async (nom: string, envoi: Envoi) => {
    const avant = photo(serveur.dossier);
    const prets = preparations();
    for (const [jeton, origine] of [[null], [jetons.lecteur], [jetons.assistant], [jetons.proprietaire, 'https://ailleurs.exemple.test']]) {
      const r = await appeler(serveur, jeton ?? null, nom, envoi, origine ?? serveur.adresse);
      expect(jetonDe(r.texte), nom).toBeUndefined();
      expect(preparations(), nom).toEqual(prets);
      expect(photo(serveur.dossier), nom).toBe(avant);
    }
    faits.add(nom);
  };
  const preparerRetour = async () => {
    const r = await appeler(serveur, jetons.proprietaire, 'voirRestauration', { seul: { sauvegarde } });
    const jeton = jetonDe(r.texte);
    expect(jeton, r.texte.slice(0, 600)).toBeTruthy();
    return jeton!;
  };
  await refusRestauration('voirRestauration', { seul: { sauvegarde } });
  const premier = await preparerRetour();
  await refusRestauration('abandonnerRestauration', { valeurs: [premier] });
  await appeler(serveur, jetons.proprietaire, 'abandonnerRestauration', { valeurs: [premier] });
  expect(preparations()).not.toContain(premier);

  const second = await preparerRetour();
  const restaurer = { avant: { jeton: second, mot: 'RESTAURER' } };
  await refusRestauration('faireRestauration', restaurer);
  const avantRetour = photo(serveur.dossier);
  await appeler(serveur, jetons.proprietaire, 'faireRestauration', restaurer);
  expect(photo(serveur.dossier)).not.toBe(avantRetour);

  // ——— Les deux actions ouvertes à un visiteur.
  const avant = photo(serveur.dossier);
  await appeler(serveur, null, 'deconnexion', { valeurs: [] });
  const faux = await appeler(serveur, null, 'accepter', { avant: { jeton: 'jeton-devine', nouveau, confirmation: nouveau } });
  expect(faux.texte).toContain('Ce lien ne sert plus');
  expect(photo(serveur.dossier)).toBe(avant);

  // Plus aucune action sans essai : une nouvelle action fait échouer ce test.
  expect(ACTIONS.map((a) => a.nom).filter((n) => !faits.has(n) && !SANS_ROLE.includes(n))).toEqual([]);
});

test('l’assistant ne touche à rien de caché, et l’on ne lui dit pas que cela existe', async ({ serveur, isMobile }) => {
  test.skip(isMobile, 'Aucun écran ici : une seule fois suffit.');
  const c = (await preparer(serveur.dossier, 'roles')) as Cas;
  const jetons = serveur.jetons as Jetons;
  const rev = (numero: string) =>
    String(lireBase(serveur.dossier, (db) => db.prepare('SELECT revision FROM fiches WHERE numero = ?').pluck().get(numero) ?? 1));
  /** Le résultat de l'action, sans l'en-tête de Next. */
  const reponse = async (nom: string, envoi: Envoi) =>
    (await appeler(serveur, jetons.assistant, nom, envoi)).texte.split('\n').slice(1).join('\n');
  const avant = photo(serveur.dossier);

  const essais: [string, (numero: string) => Envoi][] = [
    ['modifierFiche', (numero) => ({ avant: { numero, revision: rev(numero), avant: '{}', resume: 'Intrusion' } })],
    ['programmerRappel', (numero) => ({ avant: { numero, revision: rev(numero), rappelLe: jour(1) } })],
    ['reprendreVersion', (numero) => ({ avant: { numero, revision: rev(numero), version: '1' } })],
    ['ajouter', (fiche) => ({ avant: { fiche, support: 'lettre', lien: '', sortiLe: jour() } })],
    ['publie', (fiche) => ({ avant: { fiche, support: 'site', versionNumero: '1', texte: 'ZZ', lien: '', sortiLe: jour() } })],
  ];
  for (const [nom, envoi] of essais) {
    const absente = await reponse(nom, envoi('PRV-9999'));
    for (const n of [c.lancee, c.jamais]) {
      const cachee = await reponse(nom, envoi(n));
      expect(cachee.replaceAll(n, 'PRV-9999'), `${nom} ${n}`).toBe(absente);
      expect(cachee, `${nom} ${n}`).not.toContain('ZZCACHE');
    }
  }
  // Une sortie d'une fiche cachée : même réponse qu'une sortie inconnue.
  expect(await reponse('ajouterLien', { avant: { id: c.usageCache, lien: 'https://exemple.test/x' } })).toBe(
    await reponse('ajouterLien', { avant: { id: 'inconnue', lien: 'https://exemple.test/x' } }),
  );
  await reponse('retirer', { seul: { id: c.usageCache } });
  // Lier une fiche à une fiche cachée.
  for (const rubrique of ['dependances', 'reponsesRequises']) {
    const r = await reponse('ajouterFiche', { avant: { type: 'preuve', titre: 'Lien interdit', [rubrique]: c.jamais } });
    expect(r).toContain(`La fiche ${c.jamais} est introuvable.`);
  }
  expect(photo(serveur.dossier)).toBe(avant);

  // Ce qu'il enregistre sur une fiche visible garde les liens cachés qu'elle avait.
  await reponse('modifierFiche', {
    avant: { numero: c.enAttente, revision: rev(c.enAttente), avant: '{}', dependances: c.socle, risque: 'effacé' },
  });
  const liens = lireBase(serveur.dossier, (db) => ({
    dependances: db.prepare('SELECT cible FROM dependances d JOIN fiches f ON f.id = d.fiche_id WHERE f.numero = ? ORDER BY cible').pluck().all(c.enAttente),
    risque: db.prepare('SELECT risque FROM fiches WHERE numero = ?').pluck().get(c.enAttente),
  }));
  expect(liens).toEqual({ dependances: [c.jamais, c.socle].sort(), risque: 'ZZCACHERISQUE' });
});
