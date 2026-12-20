ALTER TABLE game ADD COLUMN system_mode TEXT NOT NULL DEFAULT 'table' CHECK (system_mode IN ('table', 'organiser', 'players'));
ALTER TABLE game ADD COLUMN map_visibility TEXT NOT NULL DEFAULT 'start' CHECK (map_visibility IN ('start', 'factions'));
ALTER TABLE game ADD COLUMN pile_mode TEXT NOT NULL DEFAULT 'kept' CHECK (pile_mode IN ('kept', 'passed'));
ALTER TABLE game ADD COLUMN layout_slug TEXT;
ALTER TABLE game ADD COLUMN map_revealed INTEGER NOT NULL DEFAULT 0 CHECK (map_revealed IN (0, 1));
ALTER TABLE game ADD COLUMN build_closed INTEGER NOT NULL DEFAULT 0 CHECK (build_closed IN (0, 1));

CREATE TABLE game_map (
  game_id TEXT PRIMARY KEY REFERENCES game (id) ON DELETE CASCADE,
  name TEXT,
  pairs INTEGER NOT NULL CHECK (pairs IN (0, 1)),
  red_share REAL NOT NULL CHECK (red_share BETWEEN 0 AND 1),
  min_alpha INTEGER NOT NULL,
  min_beta INTEGER NOT NULL,
  min_legendary INTEGER NOT NULL,
  max_legendary INTEGER
) STRICT;

CREATE TABLE game_map_space (
  game_id TEXT NOT NULL REFERENCES game_map (game_id) ON DELETE CASCADE,
  q INTEGER NOT NULL,
  r INTEGER NOT NULL,
  kind TEXT NOT NULL CHECK (kind IN ('system', 'home', 'lane')),
  tile TEXT,
  turn INTEGER CHECK (turn BETWEEN 0 AND 5),
  seat INTEGER CHECK (seat >= 0),
  locked INTEGER NOT NULL CHECK (locked IN (0, 1)),
  PRIMARY KEY (game_id, q, r),
  UNIQUE (game_id, seat),
  CHECK ((kind = 'lane') = (turn IS NOT NULL)),
  CHECK ((kind = 'home') = (seat IS NOT NULL)),
  CHECK (kind <> 'lane' OR tile IS NOT NULL)
) STRICT;

CREATE TABLE game_map_weight (
  game_id TEXT NOT NULL REFERENCES game_map (game_id) ON DELETE CASCADE,
  weight TEXT NOT NULL,
  value REAL NOT NULL,
  PRIMARY KEY (game_id, weight)
) STRICT;

CREATE TABLE pile_tile (
  game_id TEXT NOT NULL REFERENCES game (id) ON DELETE CASCADE,
  pile INTEGER CHECK (pile >= 0),
  position INTEGER NOT NULL,
  tile TEXT NOT NULL,
  PRIMARY KEY (game_id, tile)
) STRICT;

CREATE TABLE placement (
  game_id TEXT NOT NULL REFERENCES game (id) ON DELETE CASCADE,
  position INTEGER NOT NULL,
  q INTEGER NOT NULL,
  r INTEGER NOT NULL,
  tile TEXT NOT NULL,
  player_id TEXT NOT NULL,
  automatic INTEGER NOT NULL CHECK (automatic IN (0, 1)),
  by_organiser INTEGER NOT NULL CHECK (by_organiser IN (0, 1)),
  placed_by_name TEXT,
  PRIMARY KEY (game_id, position),
  UNIQUE (game_id, q, r),
  FOREIGN KEY (player_id, game_id) REFERENCES player (id, game_id) ON DELETE CASCADE
) STRICT;
