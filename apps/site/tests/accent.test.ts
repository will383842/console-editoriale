import { describe, expect, it } from 'vitest';
import { couleur } from '../src/lib/couleurs.ts';

const lumiere = (hexa: string) => {
  const [r, v, b] = [1, 3, 5].map((i) => {
    const c = parseInt(hexa.slice(i, i + 2), 16) / 255;
    return c <= 0.04045 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4;
  }) as [number, number, number];
  return 0.2126 * r + 0.7152 * v + 0.0722 * b;
};
const contraste = (a: string, b: string) => {
  const [haut, bas] = [lumiere(a), lumiere(b)].sort((x, y) => y - x) as [number, number];
  return (haut + 0.05) / (bas + 0.05);
};

describe('couleur d’accent', () => {
  it('reste lisible, sur le fond comme sous du texte blanc', () => {
    expect(contraste(couleur('accent'), couleur('fond'))).toBeGreaterThanOrEqual(4.5);
    expect(contraste(couleur('accent'), '#ffffff')).toBeGreaterThanOrEqual(4.5);
  });
});
