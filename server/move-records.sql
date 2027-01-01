-- Once, on a database from before 2027-01-01, ahead of schema.sql (which makes the new tables `days`, `jumps` and `errors`) and of the
-- server that needs them. 0 is a player who has not ridden since. App Attest and the badge only add tables, so schema.sql does for them.
ALTER TABLE riders ADD COLUMN last INTEGER NOT NULL DEFAULT 0;
