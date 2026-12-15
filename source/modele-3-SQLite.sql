-- DB STORE / Catalogue musical / SQLite
PRAGMA foreign_keys = ON;

CREATE TABLE artistes (
  id INTEGER PRIMARY KEY,
  nom TEXT NOT NULL
);

CREATE TABLE albums (
  id INTEGER PRIMARY KEY,
  artistes_id INTEGER NOT NULL,
  titre TEXT NOT NULL,
  FOREIGN KEY (artistes_id) REFERENCES artistes(id)
);

CREATE TABLE pistes (
  id INTEGER PRIMARY KEY,
  albums_id INTEGER NOT NULL,
  titre TEXT NOT NULL,
  duree INTEGER NOT NULL,
  FOREIGN KEY (albums_id) REFERENCES albums(id)
);

CREATE TABLE playlists (
  id INTEGER PRIMARY KEY,
  nom TEXT NOT NULL
);

CREATE TABLE selections (
  id INTEGER PRIMARY KEY,
  playlists_id INTEGER NOT NULL,
  pistes_id INTEGER NOT NULL,
  position_num INTEGER NOT NULL,
  FOREIGN KEY (playlists_id) REFERENCES playlists(id),
  FOREIGN KEY (pistes_id) REFERENCES pistes(id)
);
