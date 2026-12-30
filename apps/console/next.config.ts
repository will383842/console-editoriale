import path from 'node:path';
import type { NextConfig } from 'next';

const config: NextConfig = {
  output: 'standalone',
  outputFileTracingRoot: path.join(import.meta.dirname, '../../'),
  // Les migrations sont lues sur le disque ; les données ne doivent jamais partir avec la construction.
  // Sous Windows, Next oublie les DLL chargées par sharp : sans elles, aucun écran à images ne marche.
  outputFileTracingIncludes: {
    // Deux emplacements selon l'installation de pnpm : isolée, ou à plat (scripts/demarrer.ps1).
    '/*': [
      './migrations/*.sql',
      '../../node_modules/.pnpm/@img+sharp-win32-*/node_modules/@img/*/lib/*.dll',
      '../../node_modules/@img/sharp-win32-*/lib/*.dll',
    ],
  },
  outputFileTracingExcludes: { '/*': ['./donnees/**/*', './tests/**/*'] },
  transpilePackages: ['@console/noyau', '@console/donnees'],
  poweredByHeader: false,
  // Aucun optimiseur d'image : il garderait en cache des images réservées à une session.
  images: { unoptimized: true },
  // Next ne doit ni créer ni modifier de consignes pour agents (AGENTS.md).
  agentRules: false,
  experimental: {
    agentUpgrade: false,
    // Fichiers reçus (import, copie chiffrée) : les écrans vérifient ensuite leur propre limite.
    serverActions: { bodySizeLimit: '61mb' },
    proxyClientMaxBodySize: '61mb',
  },
  async headers() {
    return [
      {
        source: '/:chemin*',
        headers: [
          { key: 'X-Content-Type-Options', value: 'nosniff' },
          { key: 'Referrer-Policy', value: 'no-referrer' },
          { key: 'X-Robots-Tag', value: 'noindex, nofollow' },
          { key: 'X-Frame-Options', value: 'DENY' },
          { key: 'Cross-Origin-Opener-Policy', value: 'same-origin' },
          { key: 'Permissions-Policy', value: 'camera=(), microphone=(), geolocation=()' },
        ],
      },
      // Ajouter et modifier marchent sans JavaScript : le navigateur doit alors dire d'où vient
      // l'envoi. « same-origin » le dit à la console seule, jamais à un autre site.
      ...['/bibliotheque/ajouter', '/fiches/:numero/modifier'].map((source) => ({
        source,
        headers: [{ key: 'Referrer-Policy', value: 'same-origin' }],
      })),
    ];
  },
};

export default config;
