-- DB STORE / Gestion de projets / SQLite
PRAGMA foreign_keys = ON;

CREATE TABLE projets (
  id INTEGER PRIMARY KEY,
  nom TEXT NOT NULL
);

CREATE TABLE phases (
  id INTEGER PRIMARY KEY,
  projets_id INTEGER NOT NULL,
  nom TEXT NOT NULL,
  FOREIGN KEY (projets_id) REFERENCES projets(id)
);

CREATE TABLE taches (
  id INTEGER PRIMARY KEY,
  phases_id INTEGER NOT NULL,
  titre TEXT NOT NULL,
  statut TEXT NOT NULL,
  FOREIGN KEY (phases_id) REFERENCES phases(id)
);

CREATE TABLE etiquettes (
  id INTEGER PRIMARY KEY,
  nom TEXT NOT NULL
);

CREATE TABLE classement (
  id INTEGER PRIMARY KEY,
  taches_id INTEGER NOT NULL,
  etiquettes_id INTEGER NOT NULL,
  FOREIGN KEY (taches_id) REFERENCES taches(id),
  FOREIGN KEY (etiquettes_id) REFERENCES etiquettes(id)
);
