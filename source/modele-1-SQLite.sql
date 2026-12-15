-- DB STORE / Bibliothèque / SQLite
PRAGMA foreign_keys = ON;

CREATE TABLE editeurs (
  id INTEGER PRIMARY KEY,
  nom TEXT NOT NULL
);

CREATE TABLE livres (
  id INTEGER PRIMARY KEY,
  titre TEXT NOT NULL,
  isbn TEXT NOT NULL,
  editeurs_id INTEGER NOT NULL,
  FOREIGN KEY (editeurs_id) REFERENCES editeurs(id)
);

CREATE TABLE auteurs (
  id INTEGER PRIMARY KEY,
  nom TEXT NOT NULL
);

CREATE TABLE contributions (
  id INTEGER PRIMARY KEY,
  livres_id INTEGER NOT NULL,
  auteurs_id INTEGER NOT NULL,
  FOREIGN KEY (livres_id) REFERENCES livres(id),
  FOREIGN KEY (auteurs_id) REFERENCES auteurs(id)
);

CREATE TABLE exemplaires (
  id INTEGER PRIMARY KEY,
  livres_id INTEGER NOT NULL,
  code TEXT NOT NULL,
  FOREIGN KEY (livres_id) REFERENCES livres(id)
);
