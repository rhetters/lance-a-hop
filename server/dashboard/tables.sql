-- What the dashboard adds to the database (docs/dashboard.md). Nobody is named in either.

-- One line: how things stood when the timer last looked, as lists in JSON. `limits` is null while they cannot be measured.
CREATE TABLE IF NOT EXISTS alarms (
  one INTEGER PRIMARY KEY CHECK (one = 1),
  at INTEGER NOT NULL,
  errors TEXT NOT NULL,
  limits TEXT
);

-- What came of telling a top ride again. `n` and `at` are the rowid and the time of its line in `jumps`. `landings` is null while it has not
-- been told to its end.
CREATE TABLE IF NOT EXISTS looks (
  n INTEGER NOT NULL,
  at INTEGER NOT NULL,
  landings INTEGER,
  perfects INTEGER,
  steady REAL,
  PRIMARY KEY (n, at)
) WITHOUT ROWID;
