// Réécrit la photo : seuls les pixels passent. Lieu de prise de vue, appareil et auteur restent chez vous.
import sharp from 'sharp';

export async function ecrirePhotoPropre(source: string, sortie: string): Promise<void> {
  // autoOrient : l'orientation fait partie des informations retirées, on l'applique avant.
  await sharp(source).autoOrient().resize({ width: 1600, withoutEnlargement: true }).toFile(sortie);
}
