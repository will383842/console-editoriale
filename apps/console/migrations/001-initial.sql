-- Schéma de départ de la console.

CREATE TABLE comptes (
  id TEXT PRIMARY KEY,
  identifiant TEXT NOT NULL UNIQUE COLLATE NOCASE,
  nom TEXT NOT NULL,
  role TEXT NOT NULL CHECK (role IN ('proprietaire','assistant','lecteur')),
  mot_de_passe TEXT NOT NULL,
  totp_secret TEXT,
  totp_secret_attente TEXT,
  totp_dernier INTEGER NOT NULL DEFAULT 0,
  actif INTEGER NOT NULL DEFAULT 1,
  cree_le TEXT NOT NULL
);

CREATE TABLE sessions (
  empreinte TEXT PRIMARY KEY,
  compte_id TEXT NOT NULL REFERENCES comptes(id),
  creee_le TEXT NOT NULL,
  vue_le TEXT NOT NULL,
  expire_le TEXT NOT NULL
);
CREATE INDEX sessions_compte ON sessions(compte_id);

CREATE TABLE codes_secours (
  compte_id TEXT NOT NULL REFERENCES comptes(id),
  empreinte TEXT NOT NULL,
  utilise_le TEXT,
  PRIMARY KEY (compte_id, empreinte)
);

CREATE TABLE essais_connexion (
  id INTEGER PRIMARY KEY,
  cle TEXT NOT NULL,
  le TEXT NOT NULL
);
CREATE INDEX essais_cle ON essais_connexion(cle, le);
CREATE INDEX essais_le ON essais_connexion(le);

CREATE TABLE premier_demarrage (
  id INTEGER PRIMARY KEY CHECK (id = 1),
  empreinte TEXT NOT NULL
);

CREATE TABLE types (
  code TEXT PRIMARY KEY,
  nom TEXT NOT NULL,
  prefixe TEXT NOT NULL UNIQUE,
  ordre INTEGER NOT NULL,
  actif INTEGER NOT NULL DEFAULT 1
);
INSERT INTO types (code, nom, prefixe, ordre) VALUES
  ('video', 'Vidéo', 'VID', 1),
  ('article-de-presse', 'Article de presse', 'PRE', 2),
  ('article-de-blog', 'Article de blog', 'BLOG', 3),
  ('podcast', 'Podcast', 'POD', 4),
  ('interview', 'Interview', 'ITW', 5),
  ('photo', 'Photo', 'PHO', 6),
  ('conference', 'Conférence', 'CONF', 7),
  ('temoignage', 'Témoignage', 'TEM', 8),
  ('histoire', 'Histoire', 'HIS', 9),
  ('conviction', 'Conviction', 'CONV', 10),
  ('chiffre', 'Chiffre', 'CHI', 11),
  ('preuve', 'Preuve', 'PRV', 12);

-- Dernier numéro donné par préfixe. Il ne redescend jamais.
CREATE TABLE compteurs (
  prefixe TEXT PRIMARY KEY,
  dernier INTEGER NOT NULL
);
CREATE TRIGGER compteurs_croissants BEFORE UPDATE ON compteurs
  WHEN NEW.dernier < OLD.dernier OR NEW.prefixe <> OLD.prefixe
  BEGIN SELECT RAISE(ABORT, 'un compteur ne redescend jamais'); END;
CREATE TRIGGER compteurs_gardes BEFORE DELETE ON compteurs
  BEGIN SELECT RAISE(ABORT, 'un compteur ne se supprime pas'); END;

CREATE TABLE fiches (
  id INTEGER PRIMARY KEY,
  numero TEXT NOT NULL UNIQUE,
  type TEXT NOT NULL REFERENCES types(code),
  titre TEXT NOT NULL,
  titre_public TEXT,
  resume TEXT NOT NULL,
  source TEXT,
  auteur TEXT,
  date_evenement TEXT,
  lien TEXT,
  niveau TEXT NOT NULL CHECK (niveau IN ('ouvert','eteint','plus_tard','jamais')),
  allumee INTEGER NOT NULL CHECK (allumee IN (0,1)),
  allumee_le TEXT,
  eteinte_le TEXT,
  premiere_confirmation_le TEXT,
  contenu_de_tiers INTEGER NOT NULL CHECK (contenu_de_tiers IN (0,1)),
  droits_titulaire TEXT,
  droits_usage_permis TEXT,
  droits_piece TEXT,
  droits_fin_le TEXT,
  signal TEXT,
  risque TEXT,
  rappel_le TEXT,
  partagee_avec_assistant INTEGER NOT NULL CHECK (partagee_avec_assistant IN (0,1)),
  archivee_le TEXT,
  statut TEXT,
  revision INTEGER NOT NULL,
  cree_le TEXT NOT NULL,
  modifie_le TEXT NOT NULL
);
CREATE INDEX fiches_recentes ON fiches(archivee_le, modifie_le DESC);
CREATE INDEX fiches_type ON fiches(type);
CREATE INDEX fiches_niveau ON fiches(niveau);
CREATE INDEX fiches_statut ON fiches(statut);
CREATE INDEX fiches_allumee ON fiches(allumee);
CREATE INDEX fiches_rappel ON fiches(rappel_le) WHERE rappel_le IS NOT NULL;
CREATE INDEX fiches_droits ON fiches(droits_fin_le) WHERE droits_fin_le IS NOT NULL;
CREATE TRIGGER fiches_jamais_supprimees BEFORE DELETE ON fiches
  BEGIN SELECT RAISE(ABORT, 'une fiche ne se supprime pas'); END;
CREATE TRIGGER fiches_jamais_remplacees BEFORE INSERT ON fiches
  WHEN EXISTS (SELECT 1 FROM fiches WHERE numero = NEW.numero OR id = NEW.id)
  BEGIN SELECT RAISE(ABORT, 'ce numéro existe déjà'); END;
CREATE TRIGGER fiches_numero_fixe BEFORE UPDATE OF numero ON fiches
  WHEN NEW.numero <> OLD.numero
  BEGIN SELECT RAISE(ABORT, 'un numéro ne change jamais'); END;

CREATE TABLE versions (
  fiche_id INTEGER NOT NULL REFERENCES fiches(id),
  numero INTEGER NOT NULL,
  texte_public TEXT NOT NULL,
  creee_le TEXT NOT NULL,
  creee_par TEXT NOT NULL,
  validee_le TEXT,
  validee_par TEXT,
  PRIMARY KEY (fiche_id, numero)
);
-- Une version validée est figée.
CREATE TRIGGER versions_validees_figees BEFORE UPDATE ON versions
  WHEN OLD.validee_le IS NOT NULL
  BEGIN SELECT RAISE(ABORT, 'une version validée ne change pas'); END;
CREATE TRIGGER versions_gardees BEFORE DELETE ON versions
  BEGIN SELECT RAISE(ABORT, 'une version ne se supprime pas'); END;
CREATE TRIGGER versions_non_remplacees BEFORE INSERT ON versions
  WHEN EXISTS (SELECT 1 FROM versions WHERE fiche_id = NEW.fiche_id AND numero = NEW.numero AND validee_le IS NOT NULL)
  BEGIN SELECT RAISE(ABORT, 'une version validée ne change pas'); END;

-- La cible est un numéro : elle peut désigner une fiche absente.
CREATE TABLE dependances (
  fiche_id INTEGER NOT NULL REFERENCES fiches(id),
  cible TEXT NOT NULL,
  position INTEGER NOT NULL,
  PRIMARY KEY (fiche_id, cible)
);
CREATE INDEX dependances_cible ON dependances(cible);

CREATE TABLE reponses_requises (
  fiche_id INTEGER NOT NULL REFERENCES fiches(id),
  cible TEXT NOT NULL,
  position INTEGER NOT NULL,
  PRIMARY KEY (fiche_id, cible)
);

CREATE TABLE personnes (
  fiche_id INTEGER NOT NULL REFERENCES fiches(id),
  position INTEGER NOT NULL,
  nom TEXT NOT NULL,
  accord_ecrit INTEGER NOT NULL CHECK (accord_ecrit IN (0,1)),
  piece TEXT,
  PRIMARY KEY (fiche_id, position)
);

CREATE TABLE etiquettes (
  id INTEGER PRIMARY KEY,
  nom TEXT NOT NULL UNIQUE COLLATE NOCASE
);
CREATE TABLE fiche_etiquettes (
  fiche_id INTEGER NOT NULL REFERENCES fiches(id),
  etiquette_id INTEGER NOT NULL REFERENCES etiquettes(id),
  position INTEGER NOT NULL,
  PRIMARY KEY (fiche_id, etiquette_id)
);
CREATE INDEX fiche_etiquettes_etiquette ON fiche_etiquettes(etiquette_id);

CREATE TABLE publics (
  code TEXT PRIMARY KEY,
  nom TEXT NOT NULL
);
INSERT INTO publics (code, nom) VALUES
  ('medias', 'Médias'), ('dirigeants', 'Dirigeants'), ('grand_public', 'Grand public');
CREATE TABLE fiche_publics (
  fiche_id INTEGER NOT NULL REFERENCES fiches(id),
  public TEXT NOT NULL REFERENCES publics(code),
  position INTEGER NOT NULL,
  PRIMARY KEY (fiche_id, public)
);
CREATE INDEX fiche_publics_public ON fiche_publics(public);

CREATE TABLE supports (
  id INTEGER PRIMARY KEY,
  nom TEXT NOT NULL UNIQUE COLLATE NOCASE
);
CREATE TABLE fiche_supports (
  fiche_id INTEGER NOT NULL REFERENCES fiches(id),
  support_id INTEGER NOT NULL REFERENCES supports(id),
  position INTEGER NOT NULL,
  PRIMARY KEY (fiche_id, support_id)
);

CREATE TABLE usages (
  id TEXT PRIMARY KEY,
  fiche_id INTEGER NOT NULL REFERENCES fiches(id),
  version_numero INTEGER NOT NULL,
  support TEXT NOT NULL,
  lien TEXT,
  texte_exact TEXT NOT NULL,
  sorti_le TEXT NOT NULL,
  retire_le TEXT,
  tiers_non_maitrise INTEGER NOT NULL CHECK (tiers_non_maitrise IN (0,1))
);
CREATE INDEX usages_fiche ON usages(fiche_id);
CREATE INDEX usages_date ON usages(sorti_le DESC);
CREATE TRIGGER usages_gardes BEFORE DELETE ON usages
  BEGIN SELECT RAISE(ABORT, 'un usage ne se supprime pas'); END;

-- Journal : on ajoute, on ne modifie pas, on ne supprime pas.
CREATE TABLE journal (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  le TEXT NOT NULL,
  compte_id TEXT,
  auteur TEXT NOT NULL,
  action TEXT NOT NULL,
  cible TEXT,
  details TEXT
);
CREATE INDEX journal_cible ON journal(cible, id);
CREATE TRIGGER journal_non_modifiable BEFORE UPDATE ON journal
  BEGIN SELECT RAISE(ABORT, 'le journal ne se modifie pas'); END;
CREATE TRIGGER journal_non_supprimable BEFORE DELETE ON journal
  BEGIN SELECT RAISE(ABORT, 'le journal ne se supprime pas'); END;
CREATE TRIGGER journal_non_remplacable BEFORE INSERT ON journal
  WHEN EXISTS (SELECT 1 FROM journal WHERE id = NEW.id)
  BEGIN SELECT RAISE(ABORT, 'le journal ne se modifie pas'); END;

CREATE TABLE allumages (
  id INTEGER PRIMARY KEY,
  fiche_id INTEGER NOT NULL REFERENCES fiches(id),
  le TEXT NOT NULL,
  par TEXT NOT NULL,
  groupe TEXT
);
CREATE INDEX allumages_le ON allumages(le);

CREATE TABLE reglages (
  cle TEXT PRIMARY KEY,
  valeur TEXT NOT NULL
);

-- Recherche plein texte, sans accents. rowid = fiches.id.
CREATE VIRTUAL TABLE recherche USING fts5(
  numero, titre, titre_public, resume, source, auteur, texte, etiquettes,
  tokenize = "unicode61 remove_diacritics 2",
  prefix = '2 3'
);
