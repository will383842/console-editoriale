/*
 * Horloge des essais. Ce fichier n'est chargé que par les essais, avec `node --require`.
 * L'application ne lit pas HORLOGE_ESSAI : en production, la variable ne fait rien.
 * Le fichier désigné par HORLOGE_ESSAI contient l'avance, en millisecondes.
 */
const { readFileSync } = require('node:fs');

const fichier = process.env.HORLOGE_ESSAI;
if (fichier) {
  const Vraie = Date;
  const maintenant = () => {
    let avance = 0;
    try {
      avance = Number(readFileSync(fichier, 'utf8')) || 0;
    } catch {
      // Pas encore de fichier : heure réelle.
    }
    return Vraie.now() + avance;
  };
  globalThis.Date = new Proxy(Vraie, {
    construct: (cible, args, nouvelle) => Reflect.construct(cible, args.length ? args : [maintenant()], nouvelle),
    get: (cible, nom, recepteur) => (nom === 'now' ? maintenant : Reflect.get(cible, nom, recepteur)),
  });
}
