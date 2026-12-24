// Talks to the leaderboard's server. Without a connection every call simply fails and the game goes on.
import { RULES } from '../sim/replay.js';

// Where the server lives. On the dev server it is the one that `npm run board` starts, so trying things
// out never touches the real board.
const LIVE = 'https://lance-a-hop-board.lance-a-hop.workers.dev';
const HOME = import.meta.env.DEV ? `http://${window.location.hostname}:8787` : LIVE;

export const newKey = () => [...window.crypto.getRandomValues(new Uint8Array(16))].map((b) => b.toString(16).padStart(2, '0')).join('');

// Gives the answer, or an `error`: `refused` when asking again is no use, `away` when it may be later.
async function ask(path, body) {
  try {
    const res = await fetch(HOME + path, { method: 'POST', body: JSON.stringify(body), signal: AbortSignal.timeout(8000) });
    if (res.ok) return await res.json();
    return { error: res.status === 400 ? 'refused' : 'away' };
  } catch {
    return { error: 'away' };
  }
}

export const readBoard = (span, key) => ask('/board', { span, key });
export const leaveBoard = (key) => ask('/leave', { key });
export const sendRide = ({ boardKey, boardName }, { hero, riders, seed, party, free, holds }) =>
  ask('/ride', { key: boardKey, name: boardName, hero, riders, rules: RULES, run: { seed, party, free, holds } });
