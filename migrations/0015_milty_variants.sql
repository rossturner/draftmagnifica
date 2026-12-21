ALTER TABLE game ADD COLUMN milty_style TEXT CHECK (milty_style IN ('milty', 'eq', 'nucleus'));
UPDATE game SET milty_style = 'milty' WHERE setup = 'milty';

CREATE TABLE milty_fixed_system (
  game_id TEXT NOT NULL REFERENCES game (id) ON DELETE CASCADE,
  q INTEGER NOT NULL,
  r INTEGER NOT NULL,
  tile TEXT NOT NULL,
  PRIMARY KEY (game_id, q, r)
) STRICT;

CREATE TABLE milty_pick_new (
  game_id TEXT NOT NULL REFERENCES game (id) ON DELETE CASCADE,
  position INTEGER NOT NULL CHECK (position >= 0),
  player_id TEXT NOT NULL,
  kind TEXT NOT NULL CHECK (kind IN ('faction', 'slice', 'seat')),
  faction_id TEXT REFERENCES faction (id),
  slice INTEGER CHECK (slice >= 0),
  seat INTEGER CHECK (seat >= 0),
  made_by TEXT NOT NULL CHECK (made_by IN ('player', 'organiser', 'site')),
  PRIMARY KEY (game_id, position),
  FOREIGN KEY (player_id, game_id) REFERENCES player (id, game_id) ON DELETE CASCADE,
  CHECK ((kind = 'faction') = (faction_id IS NOT NULL) AND (kind = 'slice') = (slice IS NOT NULL) AND (kind = 'seat') = (seat IS NOT NULL))
) STRICT;
INSERT INTO milty_pick_new (game_id, position, player_id, kind, faction_id, slice, seat, made_by)
  SELECT game_id, position, player_id, kind, faction_id, slice, seat, CASE by_organiser WHEN 1 THEN 'organiser' ELSE 'player' END FROM milty_pick;
DROP TABLE milty_pick;
ALTER TABLE milty_pick_new RENAME TO milty_pick;
