// Schéma local de l'export public, en attendant celui du noyau.
// tests/schema.test.ts le compare aux types du noyau.
import { z } from 'zod';

const lien = z.url({ protocol: /^https?$/ });

export const schemaElement = z.strictObject({
  numero: z.string().min(1),
  type: z.string().min(1),
  titre: z.string().nullable(),
  texte: z.string(),
  date: z.iso.date().nullable(),
  lien: lien.nullable(),
  auteur: z.string().nullable(),
  publics: z.array(z.enum(['medias', 'dirigeants', 'grand_public'])),
  supports: z.array(z.string()),
});

export const schemaExport = z.strictObject({
  format: z.literal('export-public'),
  version: z.literal(1),
  genereLe: z.iso.datetime(),
  elements: z.array(schemaElement),
});

export type Element = z.infer<typeof schemaElement>;
export type PublicVise = Element['publics'][number];
