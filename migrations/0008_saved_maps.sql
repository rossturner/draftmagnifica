CREATE TABLE saved_map (
  id TEXT PRIMARY KEY,
  organiser_id TEXT NOT NULL REFERENCES organiser (id) ON DELETE CASCADE,
  name TEXT NOT NULL,
  saved_at TEXT NOT NULL
) STRICT;
CREATE INDEX saved_map_by_organiser ON saved_map (organiser_id);

CREATE TABLE saved_map_expansion (
  map_id TEXT NOT NULL REFERENCES saved_map (id) ON DELETE CASCADE,
  expansion_id TEXT NOT NULL REFERENCES expansion (id),
  PRIMARY KEY (map_id, expansion_id)
) STRICT;

CREATE TABLE saved_map_space (
  map_id TEXT NOT NULL REFERENCES saved_map (id) ON DELETE CASCADE,
  q INTEGER NOT NULL,
  r INTEGER NOT NULL,
  kind TEXT NOT NULL CHECK (kind IN ('system', 'home', 'lane')),
  tile TEXT,
  turn INTEGER CHECK (turn BETWEEN 0 AND 5),
  seat INTEGER CHECK (seat >= 0),
  PRIMARY KEY (map_id, q, r),
  UNIQUE (map_id, seat),
  CHECK ((kind = 'lane') = (turn IS NOT NULL)),
  CHECK ((kind = 'home') = (seat IS NOT NULL)),
  CHECK (kind <> 'lane' OR tile IS NOT NULL)
) STRICT;

CREATE TABLE saved_map_weight (
  map_id TEXT NOT NULL REFERENCES saved_map (id) ON DELETE CASCADE,
  weight TEXT NOT NULL,
  value REAL NOT NULL,
  PRIMARY KEY (map_id, weight)
) STRICT;
