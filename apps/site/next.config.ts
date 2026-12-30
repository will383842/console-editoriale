import type { NextConfig } from 'next';

const config: NextConfig = {
  output: 'export',
  // Des dossiers avec index.html : tout hébergeur statique sait les servir.
  trailingSlash: true,
  transpilePackages: ['@console/noyau'],
  // Next ne doit pas modifier AGENTS.md.
  agentRules: false,
};

export default config;
