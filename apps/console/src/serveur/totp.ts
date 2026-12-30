import { createHmac, randomBytes, timingSafeEqual } from 'node:crypto';

/** TOTP (RFC 6238) avec node:crypto. */
const ALPHABET = 'ABCDEFGHIJKLMNOPQRSTUVWXYZ234567';
export const PAS = 30;

export function base32(octets: Buffer): string {
  let bits = 0;
  let valeur = 0;
  let sortie = '';
  for (const octet of octets) {
    valeur = ((valeur << 8) | octet) & 0xffff;
    bits += 8;
    while (bits >= 5) {
      sortie += ALPHABET[(valeur >>> (bits - 5)) & 31];
      bits -= 5;
    }
  }
  if (bits > 0) sortie += ALPHABET[(valeur << (5 - bits)) & 31];
  return sortie;
}

export function depuisBase32(texte: string): Buffer {
  let bits = 0;
  let valeur = 0;
  const octets: number[] = [];
  for (const lettre of texte.toUpperCase().replace(/[\s=]/g, '')) {
    const rang = ALPHABET.indexOf(lettre);
    if (rang < 0) throw new Error('Secret illisible.');
    valeur = ((valeur << 5) | rang) & 0xffff;
    bits += 5;
    if (bits >= 8) {
      octets.push((valeur >>> (bits - 8)) & 255);
      bits -= 8;
    }
  }
  return Buffer.from(octets);
}

export function codeTotp(
  secret: Buffer,
  secondes: number,
  { chiffres = 6, algo = 'sha1' }: { chiffres?: number; algo?: 'sha1' | 'sha256' | 'sha512' } = {},
): string {
  const compteur = Buffer.alloc(8);
  compteur.writeBigUInt64BE(BigInt(Math.floor(secondes / PAS)));
  const hmac = createHmac(algo, secret).update(compteur).digest();
  const debut = hmac[hmac.length - 1]! & 0xf;
  const nombre = (hmac.readUInt32BE(debut) & 0x7fffffff) % 10 ** chiffres;
  return String(nombre).padStart(chiffres, '0');
}

/**
 * Rend le pas de temps du code s'il est bon (un pas d'écart accepté) et jamais
 * utilisé, sinon `null`. `dernier` est le pas du dernier code accepté.
 */
export function verifierTotp(secretBase32: string, code: string, secondes: number, dernier: number): number | null {
  if (!/^\d{6}$/.test(code)) return null;
  const secret = depuisBase32(secretBase32);
  const actuel = Math.floor(secondes / PAS);
  for (const pas of [actuel - 1, actuel, actuel + 1]) {
    if (pas > dernier && timingSafeEqual(Buffer.from(codeTotp(secret, pas * PAS)), Buffer.from(code))) return pas;
  }
  return null;
}

export const nouveauSecret = () => base32(randomBytes(20));

export function adresseOtpauth(identifiant: string, secret: string): string {
  const etiquette = `Console:${encodeURIComponent(identifiant)}`;
  return `otpauth://totp/${etiquette}?secret=${secret}&issuer=Console`;
}
