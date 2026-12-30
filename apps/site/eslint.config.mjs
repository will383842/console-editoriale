import next from 'eslint-config-next/core-web-vitals';
import tseslint from 'typescript-eslint';

const config = [
  { ignores: ['.next/**', 'out/**', 'sorties-essai/**', 'test-results/**', 'next-env.d.ts'] },
  ...next,
  ...tseslint.configs.recommended,
  {
    rules: {
      // Le site n'envoie aucun JavaScript : des liens simples suffisent.
      '@next/next/no-html-link-for-pages': 'off',
    },
  },
];

export default config;
