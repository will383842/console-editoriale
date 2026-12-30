/** Ce qu'est une image acceptée. Sans dépendance : l'écran et le serveur lisent ce fichier. */
export const FORMATS_ACCEPTES = 'image/jpeg,image/png,image/webp,image/avif';
export const FORMAT_REFUSE = 'Ce fichier n’est pas une image acceptée : JPEG, PNG, WebP ou AVIF seulement.';

/** Le format lu dans le CONTENU : 256 octets du début suffisent. Le nom et le type annoncé ne comptent pas. */
export function reconnaitre(o: Uint8Array): 'jpeg' | 'png' | 'webp' | 'avif' | null {
  const texte = (debut: number, fin: number) => String.fromCharCode(...o.subarray(debut, fin));
  if (o[0] === 0xff && o[1] === 0xd8 && o[2] === 0xff) return 'jpeg';
  if (o[0] === 0x89 && texte(1, 8) === 'PNG\r\n\x1a\n') return 'png';
  if (texte(0, 4) === 'RIFF' && texte(8, 12) === 'WEBP') return 'webp';
  if (texte(4, 8) === 'ftyp' && o.byteLength >= 16) {
    // La boîte « ftyp » donne la marque principale puis les marques compatibles. HEIC n'a jamais « avif ».
    const taille = Math.min(new DataView(o.buffer, o.byteOffset).getUint32(0), 256, o.byteLength);
    for (let i = 8; i + 4 <= taille; i += 4) {
      if (i !== 12 && ['avif', 'avis'].includes(texte(i, i + 4))) return 'avif';
    }
  }
  return null;
}
