/**
 * Refuse un gros envoi AVANT que Next ne le lise. Next met tout le corps en mémoire,
 * même sans session : quelques envois de 60 Mo suffisaient à faire tomber une petite machine.
 */
import { Server, type IncomingMessage, type ServerResponse } from 'node:http';
import type { Base } from './base';
import { enHttps, lireJeton } from './cookie';
import { lireSession } from './sessions';

/** Sans session : connexion, premier démarrage, invitation. De tout petits formulaires. */
export const SANS_SESSION_MAX = 100 * 1024;
/** Une fiche au texte très long. Seule la personne propriétaire envoie des fichiers. */
export const AUTRE_ROLE_MAX = 2 * 1024 * 1024;
/** Une image d'assistant : la limite de l'envoi, moins la place du texte et de l'emballage. */
export const IMAGE_ASSISTANT_MAX = AUTRE_ROLE_MAX - 150 * 1024;

/** Taille annoncée. Sans annonce mais avec un corps découpé : inconnue, donc « trop ». */
function taille({ headers }: IncomingMessage): number {
  if (headers['transfer-encoding'] !== undefined) return Infinity;
  return Number(headers['content-length'] ?? 0);
}

function permis(base: Base, requete: IncomingMessage): boolean {
  const octets = taille(requete);
  if (octets <= SANS_SESSION_MAX) return true;
  const annonce = requete.headers['x-forwarded-proto'];
  const jeton = lireJeton(requete.headers.cookie, enHttps(Array.isArray(annonce) ? annonce[0] : annonce));
  const role = lireSession(base.db, jeton)?.compte.role;
  return role === 'proprietaire' || (role !== undefined && octets <= AUTRE_ROLE_MAX);
}

/** S'applique à tous les serveurs HTTP du processus. Rend de quoi l'enlever (essais). */
export function garderLesEnvois(base: Base): () => void {
  const prototype = Server.prototype as { emit: (evenement: string, ...suite: unknown[]) => boolean };
  const origine = prototype.emit;
  prototype.emit = function (this: Server, evenement: string, ...suite: unknown[]) {
    if (evenement === 'request') {
      const [requete, reponse] = suite as [IncomingMessage, ServerResponse];
      if (!permis(base, requete)) {
        reponse.writeHead(413, { 'Content-Type': 'text/plain; charset=utf-8', Connection: 'close' });
        reponse.end('Envoi trop gros. Connectez-vous, puis recommencez.');
        return true;
      }
    }
    return origine.call(this, evenement, ...suite);
  };
  return () => {
    prototype.emit = origine;
  };
}
