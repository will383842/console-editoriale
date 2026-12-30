// Après « next build » : retire tout JavaScript et écrit sitemap et robots si le site est indexable.
import { readdirSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { sansScripts, fichiersReferencement } from '../src/lib/sortie.ts';
import { lireSite } from '../src/lib/site.ts';
import { ecrirePhotoPropre } from './photo-propre.ts';

const sortie = fileURLToPath(new URL('../out/', import.meta.url));

for (const nom of readdirSync(sortie, { recursive: true, encoding: 'utf8' })) {
  const chemin = join(sortie, nom);
  if (nom.endsWith('.html')) writeFileSync(chemin, sansScripts(readFileSync(chemin, 'utf8')));
  // Scripts et données de navigation de Next : plus rien ne les lit.
  else if (nom.endsWith('.js') || nom.endsWith('.txt')) rmSync(chemin);
}

const site = lireSite();
if (site.photo) await ecrirePhotoPropre(site.photo.source, join(sortie, site.photo.fichier));
for (const [nom, contenu] of Object.entries(fichiersReferencement(site))) writeFileSync(join(sortie, nom), contenu);
