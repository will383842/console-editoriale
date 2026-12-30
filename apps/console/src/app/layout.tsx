import type { Metadata, Viewport } from 'next';
import localFont from 'next/font/local';
import { connection } from 'next/server';
import './globals.css';

const manrope = localFont({
  src: '../polices/manrope-latin-wght-normal.woff2',
  weight: '200 800',
  variable: '--police',
  display: 'swap',
});

const bricolage = localFont({
  src: '../polices/bricolage-latin-wght-normal.woff2',
  weight: '200 800',
  variable: '--police-titres',
  display: 'swap',
});

export const metadata: Metadata = {
  title: { default: 'Console', template: '%s · Console' },
  robots: { index: false, follow: false },
};
export const viewport: Viewport = { width: 'device-width', initialScale: 1, viewportFit: 'cover' };

export default async function Racine({ children }: { children: React.ReactNode }) {
  // Tout est rendu à la demande : le « nonce » change à chaque fois.
  await connection();
  return (
    <html lang="fr" className={`${manrope.variable} ${bricolage.variable}`}>
      <body>{children}</body>
    </html>
  );
}
