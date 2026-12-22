ALTER TABLE game ADD COLUMN mode TEXT NOT NULL DEFAULT 'standard' CHECK (mode IN ('standard', 'twilight'));
ALTER TABLE game ADD COLUMN twilight_dealing TEXT CHECK (twilight_dealing IN ('even', 'random'));
ALTER TABLE game ADD COLUMN twilight_packs INTEGER CHECK (twilight_packs BETWEEN 1 AND 10);
ALTER TABLE assignment ADD COLUMN king_id TEXT;
ALTER TABLE assignment ADD COLUMN home_id TEXT;

CREATE TABLE twilight_dealt (
  game_id TEXT NOT NULL REFERENCES game (id) ON DELETE CASCADE,
  draft TEXT NOT NULL CHECK (draft IN ('reference', 'splice')),
  hand INTEGER NOT NULL CHECK (hand >= 0),
  position INTEGER NOT NULL CHECK (position >= 0),
  card TEXT NOT NULL,
  PRIMARY KEY (game_id, draft, hand, position),
  UNIQUE (game_id, draft, card)
) STRICT;

CREATE TABLE twilight_keep (
  game_id TEXT NOT NULL REFERENCES game (id) ON DELETE CASCADE,
  draft TEXT NOT NULL CHECK (draft IN ('reference', 'splice')),
  position INTEGER NOT NULL CHECK (position >= 0),
  player_id TEXT NOT NULL,
  card TEXT NOT NULL,
  made_by TEXT NOT NULL CHECK (made_by IN ('player', 'site')),
  PRIMARY KEY (game_id, draft, position),
  UNIQUE (game_id, draft, card),
  FOREIGN KEY (player_id, game_id) REFERENCES player (id, game_id) ON DELETE CASCADE
) STRICT;

CREATE TABLE twilight_assignment (
  player_id TEXT PRIMARY KEY,
  game_id TEXT NOT NULL REFERENCES game (id) ON DELETE CASCADE,
  priority_card TEXT NOT NULL,
  home_card TEXT NOT NULL,
  units_card TEXT NOT NULL,
  FOREIGN KEY (player_id, game_id) REFERENCES player (id, game_id) ON DELETE CASCADE
) STRICT;
CREATE INDEX twilight_assignment_by_game ON twilight_assignment (game_id);

CREATE TABLE twilight_king_rank (
  game_id TEXT NOT NULL REFERENCES game (id) ON DELETE CASCADE,
  player_id TEXT NOT NULL,
  rank INTEGER NOT NULL CHECK (rank >= 1),
  king_id TEXT NOT NULL,
  PRIMARY KEY (game_id, player_id, rank),
  UNIQUE (player_id, king_id),
  FOREIGN KEY (player_id, game_id) REFERENCES player (id, game_id) ON DELETE CASCADE
) STRICT;

CREATE TABLE twilight_objective (
  game_id TEXT NOT NULL REFERENCES game (id) ON DELETE CASCADE,
  position INTEGER NOT NULL CHECK (position >= 0),
  objective TEXT NOT NULL,
  PRIMARY KEY (game_id, position)
) STRICT;

CREATE TABLE twilight_starting (
  game_id TEXT NOT NULL REFERENCES game (id) ON DELETE CASCADE,
  player_id TEXT NOT NULL,
  position INTEGER NOT NULL CHECK (position >= 0),
  card TEXT NOT NULL,
  PRIMARY KEY (game_id, player_id, position),
  FOREIGN KEY (player_id, game_id) REFERENCES player (id, game_id) ON DELETE CASCADE
) STRICT;

CREATE TABLE milty_pick_new (
  game_id TEXT NOT NULL REFERENCES game (id) ON DELETE CASCADE,
  position INTEGER NOT NULL CHECK (position >= 0),
  player_id TEXT NOT NULL,
  kind TEXT NOT NULL CHECK (kind IN ('faction', 'slice', 'seat', 'pack', 'king')),
  faction_id TEXT REFERENCES faction (id),
  slice INTEGER CHECK (slice >= 0),
  seat INTEGER CHECK (seat >= 0),
  pack INTEGER CHECK (pack >= 0),
  king_id TEXT,
  made_by TEXT NOT NULL CHECK (made_by IN ('player', 'organiser', 'site')),
  PRIMARY KEY (game_id, position),
  FOREIGN KEY (player_id, game_id) REFERENCES player (id, game_id) ON DELETE CASCADE,
  CHECK ((kind = 'faction') = (faction_id IS NOT NULL) AND (kind = 'slice') = (slice IS NOT NULL) AND (kind = 'seat') = (seat IS NOT NULL) AND (kind = 'pack') = (pack IS NOT NULL) AND (kind = 'king') = (king_id IS NOT NULL))
) STRICT;
INSERT INTO milty_pick_new (game_id, position, player_id, kind, faction_id, slice, seat, made_by)
  SELECT game_id, position, player_id, kind, faction_id, slice, seat, made_by FROM milty_pick;
DROP TABLE milty_pick;
ALTER TABLE milty_pick_new RENAME TO milty_pick;
