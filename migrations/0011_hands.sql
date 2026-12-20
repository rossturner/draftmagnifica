ALTER TABLE pile_tile RENAME TO hand_tile;
ALTER TABLE hand_tile RENAME COLUMN pile TO hand;
ALTER TABLE game RENAME COLUMN pile_mode TO hand_mode;
