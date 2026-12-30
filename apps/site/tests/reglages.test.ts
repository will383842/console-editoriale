import { describe, expect, it } from 'vitest';
import { estIndexable, lireReglages } from '../src/lib/reglages.ts';

const complet = { SITE_INDEXABLE: 'oui', SITE_URL: 'https://exemple.test/' };

describe('réglages', () => {
  it('indexable seulement avec « oui », une adresse et du contenu', () => {
    expect(estIndexable(lireReglages(complet), 1)).toBe(true);
    expect(estIndexable(lireReglages(complet), 0)).toBe(false);
    expect(estIndexable(lireReglages({ ...complet, SITE_INDEXABLE: 'non' }), 1)).toBe(false);
    expect(estIndexable(lireReglages({ ...complet, SITE_INDEXABLE: 'true' }), 1)).toBe(false);
    expect(estIndexable(lireReglages({ SITE_INDEXABLE: 'oui' }), 1)).toBe(false);
  });

  it('refuse une adresse dangereuse', () => {
    expect(lireReglages({ SITE_URL: 'javascript:alert(1)' }).url).toBeNull();
    expect(lireReglages({ CONTACT_ADRESSE: 'javascript:alert(1)' }).contact).toBeNull();
    expect(lireReglages({ CONTACT_ADRESSE: 'a@exemple.test?bcc=b@exemple.test' }).contact).toBeNull();
    expect(lireReglages({ CONTACT_ADRESSE: ' contact@exemple.test ' }).contact).toBe('contact@exemple.test');
  });

  it('aucun nom sans NOM_AFFICHE', () => {
    expect(lireReglages({}).nom).toBeNull();
    expect(lireReglages({ NOM_AFFICHE: ' Camille Exemple ' }).nom).toBe('Camille Exemple');
  });
});
