/**
 * Copie chiffrée : AES-256-GCM, clé tirée d'une phrase par scrypt.
 * En-tête de 40 octets, authentifié : marque (8), version (1), log2 N (1), r (1), p (1),
 * sel (16), nonce (12). Puis le contenu chiffré et le sceau (16).
 * La phrase n'est jamais enregistrée.
 */
import { createCipheriv, createDecipheriv, randomBytes, scrypt } from 'node:crypto';
import { ErreurDonnees, echec, type Lecture } from './erreurs';
import { LIMITES } from './limites';

const MARQUE = Buffer.from('CONSCOPI', 'ascii');
const VERSION = 1;
const FORTS = { logN: 17, r: 8, p: 1 };
const ENTETE = 40;
const SCEAU = 16;
const PHRASE_MIN = 12;
const MEMOIRE_MAX = 256 * 1024 * 1024;

export const MESSAGE_COPIE_ILLISIBLE = 'Phrase incorrecte ou fichier abîmé.';

function deriver(phrase: string, sel: Buffer, { logN, r, p }: typeof FORTS): Promise<Buffer> {
  const N = 2 ** logN;
  return new Promise((accepter, rejeter) => {
    scrypt(phrase.normalize('NFC'), sel, 32, { N, r, p, maxmem: 128 * r * (N + p + 2) }, (erreur, cle) =>
      erreur ? rejeter(erreur) : accepter(cle),
    );
  });
}

export async function chiffrer(clair: Uint8Array, phrase: string): Promise<Uint8Array> {
  if ([...phrase].length < PHRASE_MIN) {
    throw new ErreurDonnees([{ endroit: 'phrase', message: `La phrase compte ${PHRASE_MIN} caractères au moins.` }]);
  }
  if (clair.byteLength > LIMITES.copie) throw new ErreurDonnees([{ endroit: '', message: 'Contenu trop gros.' }]);
  const sel = randomBytes(16);
  const nonce = randomBytes(12);
  const entete = Buffer.concat([MARQUE, Buffer.from([VERSION, FORTS.logN, FORTS.r, FORTS.p]), sel, nonce]);
  const chiffre = createCipheriv('aes-256-gcm', await deriver(phrase, sel, FORTS), nonce, { authTagLength: SCEAU });
  chiffre.setAAD(entete);
  return new Uint8Array(Buffer.concat([entete, chiffre.update(clair), chiffre.final(), chiffre.getAuthTag()]));
}

/** Une mauvaise phrase et un fichier abîmé donnent la même réponse. */
export async function dechiffrer(octets: Uint8Array, phrase: string): Promise<Lecture<Uint8Array>> {
  const refus = () => echec(MESSAGE_COPIE_ILLISIBLE);
  const taille = octets.byteLength;
  if (taille < ENTETE + SCEAU || taille > LIMITES.copie + ENTETE + SCEAU) return refus();
  const tout = Buffer.from(octets.buffer, octets.byteOffset, taille);
  const [version, logN = 0, r = 0, p = 0] = tout.subarray(8, 12);
  // Les paramètres sont bornés AVANT tout calcul : un fichier piégé ne bloque pas la machine.
  const permis =
    tout.subarray(0, 8).equals(MARQUE) && version === VERSION &&
    logN >= 15 && logN <= 18 && r >= 8 && r <= 16 && p >= 1 && p <= 4 &&
    128 * r * 2 ** logN <= MEMOIRE_MAX;
  if (!permis) return refus();
  try {
    const cle = await deriver(phrase, tout.subarray(12, 28), { logN, r, p });
    const chiffre = createDecipheriv('aes-256-gcm', cle, tout.subarray(28, ENTETE), { authTagLength: SCEAU });
    chiffre.setAAD(tout.subarray(0, ENTETE));
    chiffre.setAuthTag(tout.subarray(taille - SCEAU));
    const clair = Buffer.concat([chiffre.update(tout.subarray(ENTETE, taille - SCEAU)), chiffre.final()]);
    return { ok: true, valeur: new Uint8Array(clair) };
  } catch {
    return refus();
  }
}
