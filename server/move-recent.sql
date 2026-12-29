-- Once, on a database from before 2026-12-30, ahead of schema.sql: the marks of rides move from a table of their own, which
-- kept every one for good, to the player's line. `rides` is not used any more after this.
ALTER TABLE riders ADD COLUMN recent TEXT NOT NULL DEFAULT '[]';
ALTER TABLE riders ADD COLUMN steady REAL;
