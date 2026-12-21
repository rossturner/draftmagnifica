ALTER TABLE game ADD COLUMN setup TEXT NOT NULL DEFAULT 'standard' CHECK (setup IN ('standard', 'milty'));
ALTER TABLE game ADD COLUMN milty_slice_count INTEGER CHECK (milty_slice_count BETWEEN 1 AND 40);
ALTER TABLE game ADD COLUMN milty_pool_size INTEGER CHECK (milty_pool_size BETWEEN 1 AND 100);
ALTER TABLE game ADD COLUMN milty_bans INTEGER CHECK (milty_bans IN (0, 1));
ALTER TABLE game ADD COLUMN milty_source TEXT CHECK (milty_source IN ('random', 'pasted'));
ALTER TABLE game ADD COLUMN milty_order TEXT CHECK (milty_order IN ('random', 'manual'));
ALTER TABLE player ADD COLUMN pick_position INTEGER CHECK (pick_position >= 0);

CREATE TABLE milty_slice_system (
  game_id TEXT NOT NULL REFERENCES game (id) ON DELETE CASCADE,
  slice INTEGER NOT NULL CHECK (slice >= 0),
  slot INTEGER NOT NULL CHECK (slot BETWEEN 0 AND 4),
  tile TEXT NOT NULL,
  PRIMARY KEY (game_id, slice, slot)
) STRICT;

CREATE TABLE milty_pool (
  game_id TEXT NOT NULL REFERENCES game (id) ON DELETE CASCADE,
  position INTEGER NOT NULL CHECK (position >= 0),
  faction_id TEXT NOT NULL REFERENCES faction (id),
  PRIMARY KEY (game_id, position)
) STRICT;

CREATE TABLE milty_pick (
  game_id TEXT NOT NULL REFERENCES game (id) ON DELETE CASCADE,
  position INTEGER NOT NULL CHECK (position >= 0),
  player_id TEXT NOT NULL,
  kind TEXT NOT NULL CHECK (kind IN ('faction', 'slice', 'seat')),
  faction_id TEXT REFERENCES faction (id),
  slice INTEGER CHECK (slice >= 0),
  seat INTEGER CHECK (seat >= 0),
  by_organiser INTEGER NOT NULL CHECK (by_organiser IN (0, 1)),
  PRIMARY KEY (game_id, position),
  FOREIGN KEY (player_id, game_id) REFERENCES player (id, game_id) ON DELETE CASCADE,
  CHECK ((kind = 'faction') = (faction_id IS NOT NULL) AND (kind = 'slice') = (slice IS NOT NULL) AND (kind = 'seat') = (seat IS NOT NULL))
) STRICT;

CREATE TABLE milty_rule (
  game_id TEXT NOT NULL REFERENCES game (id) ON DELETE CASCADE,
  rule TEXT NOT NULL CHECK (rule IN ('minValue', 'maxValue', 'minResources', 'minInfluence', 'minOpen', 'minAlpha', 'minBeta', 'minLegendary', 'maxLegendary', 'safePath', 'frontPlanet', 'highNext')),
  value REAL NOT NULL,
  PRIMARY KEY (game_id, rule)
) STRICT;
