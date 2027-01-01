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
  -- How steady the hand was in the best quest (`steady` in src/sim/replay.js), to look at when a score seems too good.
  steady REAL,
  week_party TEXT,
  -- What the server has counted out of every ride it told again (`emptyTally` in src/sim/record.js).
  tally TEXT NOT NULL,
  -- When the name was taken, in milliseconds, and how many seconds of riding there have been since.
  since INTEGER NOT NULL,
  ridden REAL NOT NULL DEFAULT 0,
  -- Marks of the last rides, as a list, so that none counts twice.
  recent TEXT NOT NULL DEFAULT '[]',
  -- When the name was last changed, in milliseconds. 0 while it is still the first.
  named INTEGER NOT NULL DEFAULT 0,
  -- The farthest platform reached in Endless Mode, and who rode there.
  endless INTEGER NOT NULL DEFAULT 0,
  endless_party TEXT,
  -- The last day a ride came in, UTC, counted from 1970. 0 before the first.
  last INTEGER NOT NULL DEFAULT 0
);
CREATE INDEX IF NOT EXISTS by_best ON riders (best DESC);
CREATE INDEX IF NOT EXISTS by_week ON riders (week, week_best DESC);
CREATE INDEX IF NOT EXISTS by_endless ON riders (endless DESC);
CREATE INDEX IF NOT EXISTS by_name ON riders (name);

-- For each board, which score is how far down, as a list of [percent, score]. Made anew twice a day, while more are on it than get a
-- number. `turn` is the week or the Daily it is of.
CREATE TABLE IF NOT EXISTS spreads (
  span TEXT PRIMARY KEY,
  turn INTEGER NOT NULL,
  steps TEXT NOT NULL
) WITHOUT ROWID;

-- One line: what the server signs its roads with. It makes this up itself.
CREATE TABLE IF NOT EXISTS secret (
  one INTEGER PRIMARY KEY CHECK (one = 1),
  key TEXT NOT NULL
);

-- Each player's best at the Daily. Old ones are cleared away.
CREATE TABLE IF NOT EXISTS dailies (
  turn INTEGER NOT NULL,
  id TEXT NOT NULL,
  hero TEXT NOT NULL,
  score INTEGER NOT NULL,
  hops INTEGER NOT NULL,
  PRIMARY KEY (turn, id)
) WITHOUT ROWID;
CREATE INDEX IF NOT EXISTS by_turn ON dailies (turn, score DESC);

-- Who is friends with whom, once for each of the two. `pair` is the same in both, and all that the game is told of it.
CREATE TABLE IF NOT EXISTS friends (
  id TEXT NOT NULL,
  friend TEXT NOT NULL,
  pair TEXT NOT NULL,
  PRIMARY KEY (id, friend)
) WITHOUT ROWID;
CREATE INDEX IF NOT EXISTS by_pair ON friends (pair);

-- Codes that make whoever uses one a friend of `id`. Each works once, and until `until`, in milliseconds.
CREATE TABLE IF NOT EXISTS invites (
  code TEXT PRIMARY KEY,
  id TEXT NOT NULL,
  until INTEGER NOT NULL
) WITHOUT ROWID;
CREATE INDEX IF NOT EXISTS by_giver ON invites (id);

-- The race a player has open, for their friends to find.
CREATE TABLE IF NOT EXISTS races (
  id TEXT PRIMARY KEY,
  code TEXT NOT NULL,
  until INTEGER NOT NULL
) WITHOUT ROWID;
CREATE INDEX IF NOT EXISTS by_code ON races (code);

-- Expand the Kingdom: what all have given to each step that has been begun. The last is the one being filled.
CREATE TABLE IF NOT EXISTS kingdom (
  step INTEGER PRIMARY KEY,
  gold INTEGER NOT NULL DEFAULT 0,
  wood INTEGER NOT NULL DEFAULT 0,
  stone INTEGER NOT NULL DEFAULT 0,
  prestige INTEGER NOT NULL DEFAULT 0
);

-- Every gift, as much of it as was taken. `mark` is made up by the phone, which sends a gift again when it heard no
-- answer. `counted` once it is in the line of its step.
CREATE TABLE IF NOT EXISTS gifts (
  id TEXT NOT NULL,
  mark TEXT NOT NULL,
  step INTEGER NOT NULL,
  gold INTEGER NOT NULL,
  wood INTEGER NOT NULL,
  stone INTEGER NOT NULL,
  prestige INTEGER NOT NULL,
  counted INTEGER NOT NULL DEFAULT 0,
  PRIMARY KEY (id, mark)
) WITHOUT ROWID;

-- What players wrote to the maker with Send Feedback, when, in milliseconds, and on which kind of device. Not who.
CREATE TABLE IF NOT EXISTS notes (
  one INTEGER PRIMARY KEY,
  at INTEGER NOT NULL,
  home TEXT NOT NULL,
  words TEXT NOT NULL
);

-- The history: what there was of each thing on a day, UTC, counted from 1970, as { "ride.quest": 12 }. Nobody is named. What the
-- words mean is in docs/leaderboard.md.
CREATE TABLE IF NOT EXISTS days (
  day INTEGER PRIMARY KEY,
  counts TEXT NOT NULL
);

-- How the rides at the top of each board were played, and by which rules, to tell them again. `turn` is the week or the Daily.
CREATE TABLE IF NOT EXISTS jumps (
  id TEXT NOT NULL,
  span TEXT NOT NULL,
  turn INTEGER NOT NULL,
  score INTEGER NOT NULL,
  at INTEGER NOT NULL,
  rules INTEGER NOT NULL,
  ride TEXT NOT NULL,
  PRIMARY KEY (id, span, turn)
);

-- Errors in the game, equal ones of a day in one line. `place` is where in the code.
CREATE TABLE IF NOT EXISTS errors (
  day INTEGER NOT NULL,
  version TEXT NOT NULL,
  platform TEXT NOT NULL,
  device TEXT NOT NULL,
  what TEXT NOT NULL,
  place TEXT NOT NULL,
  n INTEGER NOT NULL DEFAULT 1,
  PRIMARY KEY (day, version, platform, device, what, place)
) WITHOUT ROWID;

-- Who has the Contributor badge (docs/badge.md). `proof` is a hash of the store's number for the gift, so that it gives a badge to one
-- player only. `sandbox` is 1 for pretend money: testers and Apple's reviewers.
CREATE TABLE IF NOT EXISTS badges (
  id TEXT PRIMARY KEY,
  proof TEXT NOT NULL UNIQUE,
  sandbox INTEGER NOT NULL
) WITHOUT ROWID;

-- App Attest (docs/phone-apps.md): the public half of the key each iPhone signs its rides with, and how often it has signed.
CREATE TABLE IF NOT EXISTS attests (
  key TEXT PRIMARY KEY,
  id TEXT NOT NULL,
  point TEXT NOT NULL,
  counter INTEGER NOT NULL
) WITHOUT ROWID;
CREATE INDEX IF NOT EXISTS by_signer ON attests (id);

-- What a phone was given to have signed by Apple. Each works once, and until `until`, in milliseconds.
CREATE TABLE IF NOT EXISTS challenges (
  id TEXT PRIMARY KEY,
  challenge TEXT NOT NULL,
  until INTEGER NOT NULL
) WITHOUT ROWID;
