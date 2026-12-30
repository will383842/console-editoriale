import { randomBytes, scrypt, timingSafeEqual, type ScryptOptions } from 'node:crypto';
import { z } from 'zod';

const N = 2 ** 17;
const R = 8;
const P = 1;
const TAILLE = 32;

export const motDePasse = z
  .string()
  .min(12, 'Le mot de passe doit avoir au moins 12 caractères.')
  .max(200, '200 caractères au plus.');

function deriver(clair: string, sel: Buffer, options: ScryptOptions): Promise<Buffer> {
  return new Promise((resoudre, rejeter) => {
    scrypt(clair.normalize('NFC'), sel, TAILLE, { ...options, maxmem: 256 * 1024 * 1024 }, (erreur, cle) =>
      erreur ? rejeter(erreur) : resoudre(cle),
    );
  });
}

export async function hacher(clair: string): Promise<string> {
  const sel = randomBytes(16);
  const cle = await deriver(clair, sel, { N, r: R, p: P });
  return ['scrypt', N, R, P, sel.toString('base64'), cle.toString('base64')].join('$');
}

export async function verifierMotDePasse(clair: string, empreinte: string): Promise<boolean> {
  const [algo, n, r, p, sel, cle] = empreinte.split('$');
  if (algo !== 'scrypt' || !sel || !cle) return false;
  const attendue = Buffer.from(cle, 'base64');
  const obtenue = await deriver(clair, Buffer.from(sel, 'base64'), { N: Number(n), r: Number(r), p: Number(p) });
  return attendue.length === obtenue.length && timingSafeEqual(attendue, obtenue);
}
