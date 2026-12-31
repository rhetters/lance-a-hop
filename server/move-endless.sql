-- Once, on a database from before Endless Mode, and before the new server goes out.
ALTER TABLE riders ADD COLUMN endless INTEGER NOT NULL DEFAULT 0;
ALTER TABLE riders ADD COLUMN endless_party TEXT;
CREATE INDEX IF NOT EXISTS by_endless ON riders (endless DESC);
