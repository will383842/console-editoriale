-- Les images vivent dans la base : sauvegardes, copie chiffrée et restauration les prennent avec le reste.
CREATE TABLE images (
  empreinte TEXT PRIMARY KEY,
  octets BLOB NOT NULL,
  vignette BLOB NOT NULL,
  largeur INTEGER NOT NULL,
  hauteur INTEGER NOT NULL,
  -- L'image et sa vignette : c'est ce qui compte dans la limite totale.
  poids INTEGER NOT NULL,
  creee_le TEXT NOT NULL
);
CREATE TRIGGER images_gardees BEFORE DELETE ON images
  BEGIN SELECT RAISE(ABORT, 'une image ne se supprime pas'); END;
CREATE TRIGGER images_figees BEFORE UPDATE ON images
  BEGIN SELECT RAISE(ABORT, 'une image ne change pas'); END;

ALTER TABLE versions ADD COLUMN image TEXT REFERENCES images(empreinte);
CREATE INDEX versions_image ON versions(image) WHERE image IS NOT NULL;
