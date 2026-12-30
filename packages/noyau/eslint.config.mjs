import tseslint from 'typescript-eslint';

export default [
  ...tseslint.configs.recommended,
  {
    files: ['src/**/*.ts'],
    rules: {
      // Aucune horloge cachée : le temps est toujours un paramètre.
      'no-restricted-syntax': [
        'error',
        { selector: "NewExpression[callee.name='Date'][arguments.length=0]", message: 'Horloge cachée interdite.' },
        { selector: "CallExpression[callee.object.name='Date'][callee.property.name='now']", message: 'Horloge cachée interdite.' },
      ],
    },
  },
];
