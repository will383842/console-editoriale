// Fabrique les données d'essai, toutes fictives. Lancer : node essais/generer.ts
import { writeFileSync } from 'node:fs';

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
