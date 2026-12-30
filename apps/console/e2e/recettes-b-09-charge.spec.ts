/**
 * Recettes B, scénario 9 : 5 000 fiches. Temps de réponse du serveur, sur la console construite.
 * La base est chargée exprès : un tiers des fiches allumées (dont une sur cinq
 * retenue), 2 000 sorties notées.
 */
import path from 'node:path';
import type { Role } from '@console/noyau';
import Database from 'better-sqlite3';
import { expect, regarder, test } from './commun';

const LIMITE_MS = 500;
test.use({ fiches: 5000 });

function charger(dossier: string) {
  const db = new Database(path.join(dossier, 'console.sqlite'));
  db.pragma('busy_timeout = 5000');
  db.transaction(() => {
    db.exec(`UPDATE fiches SET allumee = 1, statut = 'allume', allumee_le = modifie_le
             WHERE id IN (SELECT fiche_id FROM versions WHERE validee_le IS NOT NULL) AND niveau IN ('ouvert','eteint')`);
    // Des droits expirés sur une partie : « allumées, mais retenues ».
    db.exec(`UPDATE fiches SET droits_fin_le = '2026-01-01' WHERE allumee = 1 AND id % 5 = 0`);
    db.exec(`INSERT INTO usages (id, fiche_id, version_numero, support, lien, texte_exact, sorti_le, retire_le, tiers_non_maitrise)
             SELECT 'charge-' || id, id, 1, 'site', 'https://exemple.test/' || id, 'Texte inventé.', '2026-12-01', NULL, 0
             FROM fiches WHERE id IN (SELECT fiche_id FROM versions) ORDER BY id LIMIT 2000`);
  })();
  db.close();
}

test('chaque écran répond en moins d’une demi-seconde', async ({ page, entrerComme, serveur }) => {
  test.setTimeout(240_000);
  charger(serveur.dossier);
  const adresses: [Role, string][] = [
    ['proprietaire', '/'],
    ['assistant', '/'],
    ['proprietaire', '/sorties'],
    ['proprietaire', '/sorties?support=site'],
    ['proprietaire', '/sorties?support=site&q=atelier&page=3'],
    ['assistant', '/sorties?support=site'],
    ['lecteur', '/sorties'],
    ['proprietaire', '/bibliotheque'],
    ['proprietaire', '/bibliotheque?page=200'],
    ['proprietaire', '/bibliotheque?recherche=atelier'],
    ['proprietaire', '/bibliotheque?recherche=ETE+atelier&tri=titre'],
    ['assistant', '/bibliotheque?recherche=atelier'],
    ['proprietaire', '/usages'],
  ];
  const trop: string[] = [];
  for (const [role, adresse] of adresses) {
    await entrerComme(role);
    const temps: number[] = [];
    let taille = 0;
    for (let i = 0; i < 5; i++) {
      const debut = performance.now();
      const reponse = await page.request.get(adresse);
      taille = (await reponse.body()).length;
      temps.push(performance.now() - debut);
      expect(reponse.status()).toBe(200);
    }
    const median = [...temps].sort((a, b) => a - b)[2]!;
    const ligne = `${role} ${adresse} : ${median.toFixed(0)} ms (max ${Math.max(...temps).toFixed(0)}), ${(taille / 1024).toFixed(0)} Ko`;
    console.log(ligne);
    if (median >= LIMITE_MS) trop.push(ligne);
  }
  await entrerComme('proprietaire');
  await page.goto('/');
  await regarder(page, 'recettes-b-charge-aujourdhui');
  await page.goto('/sorties?support=site');
  await regarder(page, 'recettes-b-charge-sorties');
  expect(trop).toEqual([]);
});
