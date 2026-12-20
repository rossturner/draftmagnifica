ALTER TABLE game ADD COLUMN victory_points INTEGER NOT NULL DEFAULT 10 CHECK (victory_points IN (10, 12, 14));
ALTER TABLE game ADD COLUMN cards_each INTEGER NOT NULL DEFAULT 2 CHECK (cards_each IN (1, 2));
ALTER TABLE game ADD COLUMN play_counter INTEGER NOT NULL DEFAULT 0 CHECK (play_counter >= 0);
ALTER TABLE game ADD COLUMN play_round INTEGER CHECK (play_round >= 1);
ALTER TABLE game ADD COLUMN play_winner_id TEXT;

CREATE TABLE play_record (
  game_id TEXT NOT NULL REFERENCES game (id) ON DELETE CASCADE,
  position INTEGER NOT NULL CHECK (position >= 0),
  kind TEXT NOT NULL,
  card TEXT,
  from_card TEXT,
  description TEXT,
  refers_to INTEGER,
  request_id TEXT NOT NULL,
  recorded_by TEXT,
  recorded_by_name TEXT,
  recorded_at TEXT NOT NULL,
  PRIMARY KEY (game_id, position),
  UNIQUE (game_id, request_id)
) STRICT;

CREATE TABLE play_record_player (
  game_id TEXT NOT NULL,
  position INTEGER NOT NULL,
  player_id TEXT NOT NULL,
  role TEXT NOT NULL CHECK (role IN ('player', 'other')),
  points INTEGER NOT NULL,
  PRIMARY KEY (game_id, position, player_id, role),
  FOREIGN KEY (game_id, position) REFERENCES play_record (game_id, position) ON DELETE CASCADE,
  FOREIGN KEY (player_id, game_id) REFERENCES player (id, game_id) ON DELETE CASCADE
) STRICT;
