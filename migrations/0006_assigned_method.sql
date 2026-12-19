CREATE TABLE draft_new (
  game_id TEXT PRIMARY KEY REFERENCES game (id) ON DELETE CASCADE,
  method TEXT NOT NULL CHECK (method IN ('ban_rank', 'dealt_sets', 'assigned')),
  set_size INTEGER,
  sets_visible INTEGER CHECK (sets_visible IN (0, 1)),
  CHECK ((method = 'dealt_sets') = (set_size IS NOT NULL)),
  CHECK ((method = 'dealt_sets') = (sets_visible IS NOT NULL))
) STRICT;

INSERT INTO draft_new (game_id, method, set_size, sets_visible)
SELECT game_id, method, set_size, sets_visible FROM draft;

DROP TABLE draft;

ALTER TABLE draft_new RENAME TO draft;
