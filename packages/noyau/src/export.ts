/** Export public : construit par liste blanche, contrôlé par un schéma strict. */
import { z } from 'zod';
import { indexer, tenables } from './conditions';
import { estUnJour } from './temps';
import { PUBLICS, type ElementPublic, type ExportPublic, type Fiche, type Instant } from './types';
import { versionValidee } from './versions';

const schemaLien = z.url({ protocol: /^https?$/ });

const schemaElement = z.strictObject({
  numero: z.string().min(1),
  type: z.string().min(1),
  titre: z.string().nullable(),
  texte: z.string(),
  date: z.iso.date().nullable(),
  lien: schemaLien.nullable(),
  auteur: z.string().nullable(),
  publics: z.array(z.enum(PUBLICS)),
  supports: z.array(z.string()),
});

export const schemaExportPublic: z.ZodType<ExportPublic> = z.strictObject({
  format: z.literal('export-public'),
  version: z.literal(1),
  genereLe: z.iso.datetime(),
  elements: z.array(schemaElement),
});

/**
 * Le lien s'il est une adresse web complète, sinon `null`. Refusés aussi : espaces,
 * caractères de contrôle, et identifiant ou mot de passe glissés dans l'adresse.
 */
function lienPublic(lien: string | null): string | null {
  if (lien === null || !/^https?:\/\/[^\u0000-\u0020]+$/i.test(lien) || !schemaLien.safeParse(lien).success) return null;
  const { username, password } = new URL(lien);
  return username || password ? null : lien;
}

/** Allumées, validées, droits valables, dépendances exportables. */
export function exportables(toutes: Fiche[], maintenant: Instant): Fiche[] {
  const tiennent = tenables(indexer(toutes), maintenant);
  return toutes.filter((f) => tiennent.has(f.numero));
}

function element(f: Fiche): ElementPublic {
  return {
    numero: f.numero,
    type: f.type,
    titre: f.titrePublic?.trim() ? f.titrePublic : null,
    texte: versionValidee(f)!.textePublic,
    date: f.dateEvenement !== null && estUnJour(f.dateEvenement) ? f.dateEvenement : null,
    lien: lienPublic(f.lien),
    auteur: f.auteur,
    publics: PUBLICS.filter((p) => f.publics.includes(p)),
    supports: [...f.supports],
  };
}

export function construireExport(toutes: Fiche[], maintenant: Instant): ExportPublic {
  // Ordre par numéro, sans dépendre de la langue de la machine.
  const triees = exportables(toutes, maintenant).sort((a, b) => (a.numero < b.numero ? -1 : a.numero > b.numero ? 1 : 0));
  return schemaExportPublic.parse({
    format: 'export-public',
    version: 1,
    genereLe: new Date(maintenant).toISOString(),
    elements: triees.map(element),
  });
}

/** Une image seule, sans texte : une carte vide pour le site, puisque l'export ne porte pas d'image. */
const aDuContenu = (f: Fiche) => {
  const { textePublic, image } = versionValidee(f)!;
  return !image || textePublic.trim() !== '';
};

/** Le fichier remis au site. Les écrans, eux, montrent aussi les images seules : ils gardent `construireExport`. */
export function construireExportDuSite(toutes: Fiche[], maintenant: Instant): ExportPublic {
  const pleines = new Set(exportables(toutes, maintenant).filter(aDuContenu).map((f) => f.numero));
  const sortie = construireExport(toutes, maintenant);
  return { ...sortie, elements: sortie.elements.filter((e) => pleines.has(e.numero)) };
}
