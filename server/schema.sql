-- One line for each player on the leaderboard. `id` is a hash of the secret their device keeps.
CREATE TABLE IF NOT EXISTS riders (
  id TEXT PRIMARY KEY,
  name TEXT NOT NULL,
  hero TEXT NOT NULL,
  best INTEGER NOT NULL DEFAULT 0,
  hops INTEGER NOT NULL DEFAULT 0,
  week INTEGER NOT NULL DEFAULT 0,
  week_best INTEGER NOT NULL DEFAULT 0,
  week_hops INTEGER NOT NULL DEFAULT 0,
  -- Who rode in the best quest and in the week's best, as a list. NULL for quests from before this was sent.
  party TEXT,
  week_party TEXT
);
CREATE INDEX IF NOT EXISTS by_best ON riders (best DESC);
CREATE INDEX IF NOT EXISTS by_week ON riders (week, week_best DESC);
