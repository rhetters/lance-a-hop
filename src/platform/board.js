// Talks to the leaderboard's server. Without a connection every call simply fails and the game goes on.
import { Capacitor } from '@capacitor/core';
import { proverFor, withProof } from './attest.js';

// Where the server lives. On the dev server it is the one that `npm run board` starts, so trying things
// out never touches the real board.
const LIVE = 'https://lance-a-hop-board.lance-a-hop.workers.dev';
export const HOME = import.meta.env.DEV ? `http://${window.location.hostname}:8787` : LIVE;

export const newKey = () => [...window.crypto.getRandomValues(new Uint8Array(16))].map((b) => b.toString(16).padStart(2, '0')).join('');

// Gives the answer, or an `error`: `refused` when asking again is no use, `away` when it may be later, `missing` with it when the server does not know of
// such a thing, and `broke` when it was there but failed. A refusal says `why`, and
// whatever else the server had to say.
const ask = (path, body) => send(path, JSON.stringify(body));

async function send(path, body) {
  try {
    const res = await fetch(HOME + path, { method: 'POST', body, signal: AbortSignal.timeout(8000) });
    if (res.ok) return await res.json();
    if (res.status !== 400) return { error: 'away', missing: res.status === 404, broke: res.status >= 500 };
    const { error: why, ...more } = await res.json();
    return { ...more, error: 'refused', why };
  } catch {
    return { error: 'away' };
  }
}

// Names that nobody has, one of them for the player, and roads for quests that can go on the board. Who is asking for names is only said by
// one who has a name already.
export const askNames = (key) => ask('/names', { key });
export const claimName = (key, name, hero) => ask('/name', { key, name, hero });
export const askRoads = (count) => ask('/roads', { count });
export const readBoard = (span, key, friends) => ask('/board', { span, key, friends });
export const readFriends = (key) => ask('/friends', { key });
export const newInvite = ({ boardKey, boardName, hero }) => ask('/invite', { key: boardKey, name: boardName, hero });
export const openRace = ({ boardKey, boardName, hero }) => ask('/race', { key: boardKey, name: boardName, hero });
export const readInvite = (code, key) => ask('/invited', { code, key });
export const takeInvite = ({ boardKey, boardName, hero }, code) => ask('/accept', { key: boardKey, name: boardName, hero, code });
export const endFriendship = (key, pair) => ask('/unfriend', { key, pair });
export const leaveBoard = (key) => ask('/leave', { key });
// What the phone's store gave out for a gift, in return for the Contributor badge (docs/badge.md).
export const sendProof = ({ boardKey, boardName, hero, giftProof }) => ask('/badge', { key: boardKey, name: boardName, hero, ...giftProof });
// A note to the maker. Nothing goes along that tells who wrote it, only which kind of device.
export const sendNote = (words) => ask('/note', { words, home: Capacitor.getPlatform() });
export const readKingdom = (key) => ask('/kingdom', { key });
export const sendGift = ({ boardKey, boardName, hero }, { mark, step, gold, wood, stone, prestige }) => ask('/gift', { key: boardKey, name: boardName, hero, mark, step, gift: { gold, wood, stone, prestige } });

const prover = proverFor(ask);

// `old` in the answer says that the ride was refused because the game has been updated since.
export async function sendRide({ boardKey, boardName }, { rules, kind, ride }) {
  const text = JSON.stringify({ key: boardKey, name: boardName, rules, kind, ride });
  const answer = await send('/ride', withProof(text, await prover.prove(text, boardKey)));
  if (answer.attest) await prover.forget();
  // A server that has not been updated yet takes it later.
  if (answer.why === 'newer') return { error: 'away' };
  return { ...answer, old: answer.why === 'rules' };
}
