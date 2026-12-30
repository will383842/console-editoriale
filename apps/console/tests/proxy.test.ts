import { describe, expect, it } from 'vitest';
import { config } from '../src/proxy';

const passe = (chemin: string) => new RegExp(`^${config.matcher[0]}$`).test(chemin);

describe('en-têtes de contenu', () => {
  it.each(['/', '/connexion', '/fiches/VID-0001', '/inconnu', '/favicon.ico-x', '/_next/staticx', '/_next/imagex'])(
    'la politique couvre %s', (chemin) => expect(passe(chemin)).toBe(true));
  it.each(['/_next/static/chunks/a.js', '/_next/image', '/favicon.ico', '/images/abc'])(
    'les fichiers, et les images qui ont leur propre politique, passent à côté : %s', (chemin) => expect(passe(chemin)).toBe(false));
});
