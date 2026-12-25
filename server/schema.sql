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
  -- Who rode in the best quest and in the week's best, as a list.
  party TEXT,
  week_party TEXT,
  -- What the server has counted out of every ride it told again (`emptyTally` in src/sim/record.js).
  tally TEXT NOT NULL,
  -- When the first ride came in, in milliseconds, and how many seconds of riding there have been since.
  since INTEGER NOT NULL,
  ridden REAL NOT NULL DEFAULT 0
);
CREATE INDEX IF NOT EXISTS by_best ON riders (best DESC);
CREATE INDEX IF NOT EXISTS by_week ON riders (week, week_best DESC);

-- Every ride already counted, so that none counts twice.
CREATE TABLE IF NOT EXISTS rides (
  id TEXT NOT NULL,
  mark TEXT NOT NULL,
  PRIMARY KEY (id, mark)
) WITHOUT ROWID;

-- Each player's best at the Daily. Old ones are cleared away.
CREATE TABLE IF NOT EXISTS dailies (
  turn INTEGER NOT NULL,
  id TEXT NOT NULL,
  hero TEXT NOT NULL,
  score INTEGER NOT NULL,
  hops INTEGER NOT NULL,
  PRIMARY KEY (turn, id)
) WITHOUT ROWID;
