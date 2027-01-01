// What is kept of each day, as totals that name nobody: one line to a day, so that however much a ride adds, it is one write.
export const DAY = 24 * 3600 * 1000;
export const dayOf = (now) => Math.floor(now / DAY);
// After how many days it is noted that somebody came back.
const BACK = [1, 7, 30];

// For what must never stand in the way of a ride that has been counted: the phone would send it again, and be told it came twice.
export async function quietly(work) {
  try {
    await work();
  } catch (error) {
    console.error(error);
  }
}

// Adds to the totals of today, as in { 'ride.quest': 1 }.
export function count(db, now, adds) {
  const list = Object.entries(adds).filter(([, n]) => n);
  if (!list.length) return Promise.resolve();
  const more = list.map(() => '?, COALESCE(json_extract(counts, ?), 0) + ?').join(', ');
  const values = list.flatMap(([what, n]) => [`$."${what}"`, `$."${what}"`, n]);
  return quietly(() => db.prepare(`INSERT INTO days (day, counts) VALUES (?, ?) ON CONFLICT (day) DO UPDATE SET counts = json_set(counts, ${more})`)
    .bind(dayOf(now), JSON.stringify(Object.fromEntries(list)), ...values).run());
}

// Endless has no last platform, so it is told in tens, and far out in hundreds.
const spotOf = (kind, hops) => (kind !== 'endless' ? hops : hops - (hops % (hops < 1000 ? 10 : 100)));

// What a ride that was taken adds to its day. `line` is the player's from before it. `ranked` says whether it could go on the board.
export function ofRide(line, kind, told, side, ranked, steady, now) {
  const called = kind === 'quest' && told.start ? 'coach' : kind;
  const adds = { [kind === 'side' ? `ride.side.${side}` : `ride.${called}`]: 1 };
  if (kind !== 'side') adds[`end.${called}.${spotOf(kind, told.hops)}`] = 1;
  if (!steady) adds['off.hand'] = 1;
  else if (!ranked && (called === 'quest' || kind === 'endless')) adds['off.road'] = 1;
  const today = dayOf(now);
  if (line.last === today) return adds;
  adds.rode = 1;
  // Noted once for each player and span, under the week in which they took their name, as that is when they were new.
  const first = dayOf(line.since);
  const before = (line.last || first) - first;
  for (const days of BACK) if (today - first >= days && before < days) adds[`back.${days}.${weekOfDay(first)}`] = 1;
  return adds;
}

// The same weeks as on the board, from Monday. Day 0 was a Thursday.
export const weekOfDay = (day) => Math.floor((day + 3) / 7);
