/** Recettes B : un gros envoi est refusé avant d'être lu, sauf pour la personne propriétaire. */
import { createServer, request, type Server } from 'node:http';
import type { AddressInfo } from 'node:net';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { garderLesEnvois, SANS_SESSION_MAX, AUTRE_ROLE_MAX } from '../src/serveur/envois';
import { monde, type Monde } from './outils';

let m: Monde;
let serveur: Server;
let retirer: () => void;
let lus = 0;

beforeAll(async () => {
  m = await monde();
  retirer = garderLesEnvois(m.base);
  serveur = createServer((requete, reponse) => {
    requete.on('data', (d: Buffer) => (lus += d.length));
    requete.on('end', () => reponse.end('lu'));
  });
  await new Promise<void>((r) => serveur.listen(0, '127.0.0.1', r));
});
afterAll(async () => {
  retirer();
  serveur.close();
  await m.detruire();
});

function envoyer(octets: number, jeton: string | null, decoupe = false): Promise<number> {
  return new Promise((resoudre) => {
    const envoi = request({
      port: (serveur.address() as AddressInfo).port,
      method: 'POST',
      agent: false,
      headers: {
        ...(decoupe ? {} : { 'content-length': octets }),
        ...(jeton ? { cookie: `autre=1; session=${jeton}` } : {}),
      },
    });
    envoi.on('response', (r) => (resoudre(r.statusCode!), r.resume()));
    envoi.on('error', () => resoudre(0));
    const bloc = Buffer.alloc(64 * 1024);
    for (let reste = octets; reste > 0; reste -= bloc.length) envoi.write(bloc.subarray(0, Math.min(reste, bloc.length)));
    envoi.end();
  });
}

const jeton = (role: 'proprietaire' | 'assistant' | 'lecteur') => m.demande(role).jeton;

describe('gros envois', () => {
  it('un petit formulaire passe sans session', async () => {
    expect(await envoyer(2000, null)).toBe(200);
  });

  it.each([
    ['sans session', null],
    ['avec une session inventée', 'inventee'],
  ])('%s : refusé au-delà de la limite, sans être lu', async (_nom, j) => {
    lus = 0;
    expect(await envoyer(SANS_SESSION_MAX + 1, j)).toBe(413);
    expect(lus).toBe(0);
  });

  it('un envoi sans taille annoncée est traité comme un gros envoi', async () => {
    expect(await envoyer(1000, null, true)).toBe(413);
  });

  it.each(['assistant', 'lecteur'] as const)('%s : un texte long passe, pas un gros fichier', async (role) => {
    expect(await envoyer(SANS_SESSION_MAX * 5, jeton(role))).toBe(200);
    expect(await envoyer(AUTRE_ROLE_MAX + 1, jeton(role))).toBe(413);
  });

  it('propriétaire : un gros fichier passe', async () => {
    expect(await envoyer(AUTRE_ROLE_MAX + 1, jeton('proprietaire'))).toBe(200);
  });
});
