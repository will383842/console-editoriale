-- Invitations à usage unique : le lien n'est montré qu'une fois, seule son empreinte est gardée.
CREATE TABLE invitations (
  id TEXT PRIMARY KEY,
  empreinte TEXT NOT NULL UNIQUE,
  identifiant TEXT NOT NULL COLLATE NOCASE,
  nom TEXT NOT NULL,
  role TEXT NOT NULL CHECK (role IN ('assistant','lecteur')),
  creee_le TEXT NOT NULL,
  expire_le TEXT NOT NULL,
  -- Utilisée ou annulée : le lien ne sert plus.
  close_le TEXT
);
CREATE INDEX invitations_identifiant ON invitations(identifiant);
