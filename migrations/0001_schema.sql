CREATE TABLE expansion (
  id TEXT PRIMARY KEY,
  name TEXT NOT NULL,
  requires_id TEXT REFERENCES expansion (id),
  position INTEGER NOT NULL UNIQUE
) STRICT;

CREATE TABLE faction (
  id TEXT PRIMARY KEY,
  name TEXT NOT NULL UNIQUE,
  expansion_id TEXT NOT NULL REFERENCES expansion (id)
) STRICT;

CREATE TABLE colour (
  id TEXT PRIMARY KEY,
  name TEXT NOT NULL UNIQUE,
  position INTEGER NOT NULL UNIQUE
) STRICT;

CREATE TABLE faction_colour (
  faction_id TEXT NOT NULL REFERENCES faction (id),
  rank INTEGER NOT NULL CHECK (rank >= 1),
  colour_id TEXT NOT NULL REFERENCES colour (id),
  PRIMARY KEY (faction_id, rank),
  UNIQUE (faction_id, colour_id)
) STRICT;

CREATE TABLE organiser (
  id TEXT PRIMARY KEY,
  display_name TEXT NOT NULL,
  created_at TEXT NOT NULL
) STRICT;

CREATE TABLE organiser_identity (
  provider TEXT NOT NULL CHECK (provider IN ('google', 'discord')),
  provider_user_id TEXT NOT NULL,
  organiser_id TEXT NOT NULL REFERENCES organiser (id) ON DELETE CASCADE,
  PRIMARY KEY (provider, provider_user_id)
) STRICT;

CREATE TABLE organiser_session (
  token_hash TEXT PRIMARY KEY,
  organiser_id TEXT NOT NULL REFERENCES organiser (id) ON DELETE CASCADE,
  expires_at TEXT NOT NULL
) STRICT;

CREATE TABLE game (
  id TEXT PRIMARY KEY,
  organiser_id TEXT NOT NULL REFERENCES organiser (id) ON DELETE CASCADE,
  title TEXT NOT NULL,
  planned_date TEXT CHECK (
    planned_date GLOB '[0-9][0-9][0-9][0-9]-[0-9][0-9]'
    OR planned_date GLOB '[0-9][0-9][0-9][0-9]-[0-9][0-9]-[0-9][0-9]'
  ),
  seat_mode TEXT NOT NULL CHECK (seat_mode IN ('manual', 'random')),
  colour_mode TEXT NOT NULL CHECK (colour_mode IN ('faction', 'players', 'random')),
  speaker_mode TEXT NOT NULL CHECK (speaker_mode IN ('organiser', 'random', 'draft', 'table')),
  speaker_player_id TEXT REFERENCES player (id) ON DELETE SET NULL DEFERRABLE INITIALLY DEFERRED,
  stage TEXT NOT NULL CHECK (stage IN ('setting_up', 'banning', 'ranking', 'leftover', 'picking', 'ready')),
  version INTEGER NOT NULL,
  created_at TEXT NOT NULL
) STRICT;
CREATE INDEX game_by_organiser ON game (organiser_id);

CREATE TABLE game_expansion (
  game_id TEXT NOT NULL REFERENCES game (id) ON DELETE CASCADE,
  expansion_id TEXT NOT NULL REFERENCES expansion (id),
  PRIMARY KEY (game_id, expansion_id)
) STRICT;

CREATE TABLE draft (
  game_id TEXT PRIMARY KEY REFERENCES game (id) ON DELETE CASCADE,
  method TEXT NOT NULL CHECK (method IN ('ban_rank', 'dealt_sets')),
  set_size INTEGER,
  sets_visible INTEGER CHECK (sets_visible IN (0, 1)),
  CHECK ((method = 'dealt_sets') = (set_size IS NOT NULL)),
  CHECK ((method = 'dealt_sets') = (sets_visible IS NOT NULL))
) STRICT;

CREATE TABLE player (
  id TEXT PRIMARY KEY,
  game_id TEXT NOT NULL REFERENCES game (id) ON DELETE CASCADE,
  name TEXT NOT NULL,
  seat INTEGER NOT NULL CHECK (seat >= 1),
  link_version INTEGER NOT NULL,
  is_organiser INTEGER NOT NULL CHECK (is_organiser IN (0, 1)),
  joined_after_bans INTEGER NOT NULL CHECK (joined_after_bans IN (0, 1)),
  UNIQUE (id, game_id)
) STRICT;
CREATE INDEX player_by_game ON player (game_id);

CREATE TABLE ban (
  id TEXT PRIMARY KEY,
  game_id TEXT NOT NULL REFERENCES game (id) ON DELETE CASCADE,
  player_id TEXT UNIQUE,
  faction_id TEXT REFERENCES faction (id),
  by_organiser INTEGER NOT NULL CHECK (by_organiser IN (0, 1)),
  CHECK (player_id IS NOT NULL OR faction_id IS NOT NULL),
  FOREIGN KEY (player_id, game_id) REFERENCES player (id, game_id) ON DELETE CASCADE
) STRICT;
CREATE INDEX ban_by_game ON ban (game_id);

CREATE TABLE ranking (
  player_id TEXT PRIMARY KEY REFERENCES player (id) ON DELETE CASCADE,
  by_organiser INTEGER NOT NULL CHECK (by_organiser IN (0, 1))
) STRICT;

CREATE TABLE preference (
  player_id TEXT NOT NULL REFERENCES player (id) ON DELETE CASCADE,
  rank INTEGER NOT NULL CHECK (rank >= 1),
  faction_id TEXT NOT NULL REFERENCES faction (id),
  PRIMARY KEY (player_id, rank),
  UNIQUE (player_id, faction_id)
) STRICT;

CREATE TABLE colour_preference (
  player_id TEXT NOT NULL REFERENCES player (id) ON DELETE CASCADE,
  rank INTEGER NOT NULL CHECK (rank >= 1),
  colour_id TEXT NOT NULL REFERENCES colour (id),
  PRIMARY KEY (player_id, rank),
  UNIQUE (player_id, colour_id)
) STRICT;

CREATE TABLE dealt_faction (
  player_id TEXT NOT NULL REFERENCES player (id) ON DELETE CASCADE,
  faction_id TEXT NOT NULL REFERENCES faction (id),
  picked INTEGER NOT NULL CHECK (picked IN (0, 1)),
  by_organiser INTEGER NOT NULL CHECK (by_organiser IN (0, 1)),
  PRIMARY KEY (player_id, faction_id)
) STRICT;
CREATE UNIQUE INDEX one_pick_per_player ON dealt_faction (player_id) WHERE picked = 1;

CREATE TABLE assignment (
  player_id TEXT PRIMARY KEY,
  game_id TEXT NOT NULL REFERENCES game (id) ON DELETE CASCADE,
  faction_id TEXT REFERENCES faction (id),
  colour_id TEXT REFERENCES colour (id),
  rank_received INTEGER,
  draw_position INTEGER,
  priority_position INTEGER,
  by_organiser INTEGER NOT NULL CHECK (by_organiser IN (0, 1)),
  UNIQUE (game_id, faction_id),
  UNIQUE (game_id, colour_id),
  FOREIGN KEY (player_id, game_id) REFERENCES player (id, game_id) ON DELETE CASCADE
) STRICT;
