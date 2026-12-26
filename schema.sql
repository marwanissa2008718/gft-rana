CREATE TABLE IF NOT EXISTS diaries (
  diary_id TEXT PRIMARY KEY,
  pages TEXT NOT NULL,
  updated_at INTEGER NOT NULL
);

CREATE TABLE IF NOT EXISTS wishes (
  wish_id TEXT PRIMARY KEY,
  lit TEXT NOT NULL,
  updated_at INTEGER NOT NULL
);

CREATE TABLE IF NOT EXISTS wish_stars (
  star_id TEXT PRIMARY KEY,
  text TEXT NOT NULL,
  x REAL NOT NULL,
  y REAL NOT NULL,
  ph REAL NOT NULL,
  created_at INTEGER NOT NULL
);

CREATE INDEX IF NOT EXISTS idx_wish_stars_created_at ON wish_stars(created_at);
