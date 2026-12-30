import { NextResponse, type NextRequest } from 'next/server';

/** Politique de contenu avec un « nonce » neuf à chaque demande. */
export function proxy(requete: NextRequest) {
  const nonce = Buffer.from(crypto.randomUUID()).toString('base64');
  // En développement seulement, React a besoin de « eval » et de styles en ligne.
  const dev = process.env.NODE_ENV === 'development';
  const politique = [
    "default-src 'self'",
    `script-src 'self' 'nonce-${nonce}' 'strict-dynamic'${dev ? " 'unsafe-eval'" : ''}`,
    `style-src 'self' ${dev ? "'unsafe-inline'" : `'nonce-${nonce}'`}`,
    "img-src 'self' data:",
    "font-src 'self'",
    "connect-src 'self'",
    "object-src 'none'",
    "base-uri 'none'",
    "form-action 'self'",
    "frame-ancestors 'none'",
  ].join('; ');

  const entetes = new Headers(requete.headers);
  entetes.set('x-nonce', nonce);
  entetes.set('Content-Security-Policy', politique);
  const reponse = NextResponse.next({ request: { headers: entetes } });
  reponse.headers.set('Content-Security-Policy', politique);
  reponse.headers.set('Cache-Control', 'no-store');
  return reponse;
}

export const config = { matcher: ['/((?!_next/static/|_next/image$|favicon.ico$|images/).*)'] };
