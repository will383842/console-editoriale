import { createHash, randomBytes } from 'node:crypto';

export const empreinte = (secret: string) => createHash('sha256').update(secret).digest('hex');
export const nouveauJeton = () => randomBytes(32).toString('base64url');

/** Code lisible à recopier : 16 caractères, soit 80 bits. */
export function codeLisible(): string {
  const alphabet = 'ABCDEFGHJKMNPQRSTVWXYZ0123456789';
  return [...randomBytes(16)]
    .map((o) => alphabet[o & 31])
    .join('')
    .replace(/(.{4})(?=.)/g, '$1-');
}
/** Accepte minuscules, espaces et tirets oubliés. */
export const normaliserCode = (saisie: string) => saisie.toUpperCase().replace(/[^A-Z0-9]/g, '');
