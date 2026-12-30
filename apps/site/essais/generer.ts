// Fabrique les données d'essai, toutes fictives. Lancer : node essais/generer.ts
import { writeFileSync } from 'node:fs';
import { crc32, deflateSync } from 'node:zlib';

const dossier = new URL('./donnees/', import.meta.url);
const ecrire = (nom: string, elements: unknown[]) =>
  writeFileSync(
    new URL(`${nom}.json`, dossier),
    JSON.stringify({ format: 'export-public', version: 1, genereLe: '2027-01-05T09:00:00.000Z', elements }, null, 2) + '\n',
  );

const types = [
  'article de presse', 'interview', 'podcast', 'vidéo', 'article de blog', 'conférence',
  'témoignage', 'histoire', 'conviction', 'chiffre', 'preuve', 'photo',
];
const publics = ['medias', 'dirigeants', 'grand_public'];
const phrase = 'Camille Exemple décrit ici un travail fictif, mené avec patience dans un atelier imaginaire. ';
const fin = 'Cette dernière phrase marque la fin du texte entier.';

const element = (i: number, type: string) => ({
  numero: `FICTIF-${String(i).padStart(4, '0')}`,
  type,
  titre: type === 'chiffre' ? `${i * 3} ateliers fictifs` : `Titre fictif numéro ${i} : un sujet d’essai`,
  texte: [phrase.repeat(1 + (i % 4)), phrase.repeat(3 + (i % 5)), fin].join('\n\n').trim(),
  date: `2026-${String((i % 12) + 1).padStart(2, '0')}-15`,
  lien: ['article de presse', 'interview', 'podcast', 'vidéo'].includes(type) ? `https://exemple.test/original/${i}` : null,
  auteur: type === 'article de presse' ? 'Journal Exemple' : type === 'témoignage' ? 'Dominique Essai' : null,
  publics: [publics[i % 3]],
  supports: ['site'],
});

ecrire('vide', []);
ecrire('une', [
  {
    numero: 'A-01', type: 'conviction', titre: null, texte: 'Camille Exemple dirige un atelier fictif.',
    date: null, lien: null, auteur: null, publics: [], supports: ['site'],
  },
]);

const complet = Array.from({ length: 60 }, (_, i) => element(i + 1, types[i % types.length]!));
complet[0]!.titre = 'Un titre très long ' + 'qui continue encore et encore '.repeat(6) + 'jusqu’au bout';
complet[1]!.texte = 'Motsansaucuneespace'.repeat(20) + '\n\n' + phrase + 'Accents : é è ê à ç œ.\n\n' + fin;
ecrire('complet', complet);

const balise = '<script>window.pirate=1</script><img src=x onerror="window.pirate=2">';
const hostile = {
  ...element(1, 'article de blog'), numero: '../../<b>', titre: balise,
  texte: `${balise}\n\n</script><script>window.pirate=3</script>`, auteur: balise, supports: [balise],
};
// Valide mais piégé : tout doit être affiché comme du texte.
ecrire('balises', [hostile, { ...element(2, 'article de presse'), titre: balise, auteur: balise, texte: balise }]);
// Liens dangereux et champs en trop : le fichier entier est refusé.
ecrire('hostile', [
  { ...hostile, lien: 'javascript:window.pirate=4', titreDeTravail: 'SECRET-RESERVE', risque: 'SECRET-RESERVE' },
]);

// 1, 2, 3 et 12 éléments de chaque type, plus un type ajouté depuis la console.
for (const n of [1, 2, 3, 12]) {
  let i = 0;
  ecrire(`n${n}`, [...types, 'exposition'].flatMap((type) => Array.from({ length: n }, () => {
    const e = element(++i, type);
    const court = 'Camille Exemple préfère un travail fictif bien fait à une promesse vite dite.';
    return { ...e, texte: type === 'conviction' ? court : [phrase.repeat(1 + (i % 3)).trim(), fin].join('\n\n') };
  })));
}

// Une image abstraite, fabriquée ici : aucune vraie photo dans le dépôt.
function imageFictive(largeur: number, hauteur: number): Buffer {
  const bloc = (nom: string, contenu: Buffer) => {
    const corps = Buffer.concat([Buffer.from(nom), contenu]);
    const taille = Buffer.alloc(4);
    taille.writeUInt32BE(contenu.length);
    const somme = Buffer.alloc(4);
    somme.writeUInt32BE(crc32(corps));
    return Buffer.concat([taille, corps, somme]);
  };
  const lignes = Buffer.alloc((largeur * 3 + 1) * hauteur);
  for (let y = 0; y < hauteur; y++) {
    for (let x = 0; x < largeur; x++) {
      const tete = Math.hypot(x - largeur / 2, y - hauteur * 0.4) < largeur * 0.2;
      const buste = Math.hypot((x - largeur / 2) / 1.3, y - hauteur * 1.02) < largeur * 0.34;
      const fond = 214 - Math.round((y / hauteur) * 40);
      lignes.set(tete || buste ? [92, 86, 80] : [fond, fond - 8, fond - 18], y * (largeur * 3 + 1) + 1 + x * 3);
    }
  }
  const entete = Buffer.alloc(13);
  entete.writeUInt32BE(largeur, 0);
  entete.writeUInt32BE(hauteur, 4);
  entete.set([8, 2, 0, 0, 0], 8);
  return Buffer.concat([
    Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]),
    bloc('IHDR', entete), bloc('IDAT', deflateSync(lignes)), bloc('IEND', Buffer.alloc(0)),
  ]);
}
writeFileSync(new URL('./photo-fictive.png', import.meta.url), imageFictive(800, 1000));
