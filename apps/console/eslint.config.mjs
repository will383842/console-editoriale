import next from 'eslint-config-next/core-web-vitals';
import tseslint from 'typescript-eslint';

const config = [
  { ignores: ['.next/**', 'donnees/**', 'next-env.d.ts'] },
  ...next,
  ...tseslint.configs.recommended,
];

export default config;
