import { afterEach, describe, expect, it, vi } from 'vitest';
import { enHttps, lireJeton, nomDuCookie } from '../src/serveur/cookie';

const pose = vi.hoisted(() => ({ entetes: {} as Record<string, string>, cookies: [] as [string, string, object][] }));
vi.mock('next/headers', () => ({
  headers: async () => new Headers(pose.entetes),
  cookies: async () => ({ set: (...c: [string, string, object]) => pose.cookies.push(c), get: () => undefined }),
}));

afterEach(() => {
  vi.unstubAllEnvs();
  pose.cookies = [];
  pose.entetes = {};
});

describe('cookie de session', () => {
  it('préfixé en HTTPS, nu en HTTP local', () => {
    expect(nomDuCookie(enHttps(null, 'https://console.exemple.test'))).toBe('__Host-session');
    expect(nomDuCookie(enHttps('https', undefined))).toBe('__Host-session');
    expect(nomDuCookie(enHttps('https, http', ''))).toBe('__Host-session');
    expect(nomDuCookie(enHttps('http', undefined))).toBe('session');
    expect(nomDuCookie(enHttps(null, 'http://127.0.0.1:3000'))).toBe('session');
  });

  it('en HTTPS, un cookie « session » posé par un autre service est ignoré', () => {
    expect(lireJeton('session=intrus; __Host-session=bon', true)).toBe('bon');
    expect(lireJeton('session=intrus', true)).toBeNull();
    expect(lireJeton('autre=1; session=bon', false)).toBe('bon');
    expect(lireJeton(undefined, false)).toBeNull();
  });

  it('se pose et s’efface avec Secure et Path=/, sinon le navigateur l’ignore', async () => {
    vi.stubEnv('ORIGINE_CONSOLE', 'https://console.exemple.test');
    const { poserJeton, retirerJeton } = await import('../src/serveur/next');
    await poserJeton('jeton');
    await retirerJeton();
    const commun = { httpOnly: true, sameSite: 'strict', secure: true, path: '/' };
    expect(pose.cookies).toEqual([
      ['__Host-session', 'jeton', { ...commun, maxAge: 43_200 }],
      ['__Host-session', '', { ...commun, maxAge: 0 }],
    ]);
  });
});
