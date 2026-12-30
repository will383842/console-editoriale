import { mkdtempSync, readFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import sharp from 'sharp';
import { describe, expect, it } from 'vitest';
import { ecrirePhotoPropre } from '../scripts/photo-propre.ts';

const dossier = mkdtempSync(join(tmpdir(), 'photo-propre-'));

describe('photo publiée', () => {
  it.each(['jpg', 'png', 'webp', 'avif'])('%s : aucune information cachée, image à l’endroit', async (format) => {
    const source = join(dossier, `source.${format}`);
    const sortie = join(dossier, `sortie.${format}`);
    await sharp({ create: { width: 40, height: 20, channels: 3, background: '#808080' } })
      .withExif({ IFD0: { Artist: 'SECRET-AUTEUR' }, IFD3: { GPSLatitude: '1/1 2/1 3/1', GPSLatitudeRef: 'N' } })
      .withMetadata({ orientation: 6 })
      .toFile(source);
    expect(readFileSync(source).includes('SECRET-AUTEUR')).toBe(true);

    await ecrirePhotoPropre(source, sortie);
    const lu = await sharp(sortie).metadata();
    expect([lu.exif, lu.xmp, lu.iptc]).toEqual([undefined, undefined, undefined]);
    expect(readFileSync(sortie).includes('SECRET-AUTEUR')).toBe(false);
    if (format === 'jpg') expect([lu.width, lu.height]).toEqual([20, 40]);
  });
});
