import type { Metadata, Viewport } from 'next';
import localFont from 'next/font/local';
import type { ReactNode } from 'react';
import './globals.css';

// « optional » : la police ne remplace jamais un texte déjà affiché, donc rien ne bouge (CLS 0).
const manrope = localFont({ src: '../polices/manrope-latin-wght-normal.woff2', weight: '200 800', display: 'optional' });

export const metadata: Metadata = { referrer: 'no-referrer' };
export const viewport: Viewport = { themeColor: '#faf8f5', colorScheme: 'light' };

// Le site n'exécute aucun script et ne charge rien d'ailleurs.
const POLITIQUE =
  "default-src 'none'; style-src 'self'; font-src 'self'; img-src 'self' data:; base-uri 'none'; form-action 'none'";

export default function Gabarit({ children }: { children: ReactNode }) {
  return (
    <html lang="fr" className={manrope.className}>
      <head>
        {process.env.NODE_ENV === 'production' && <meta httpEquiv="Content-Security-Policy" content={POLITIQUE} />}
      </head>
      <body>{children}</body>
    </html>
  );
}
