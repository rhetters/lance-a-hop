// The dashboard as a page: plain HTML without any script, so that nothing a player wrote can ever run in it.
import { QUEST, WORLD } from '../../src/data/config.js';
import { nameOf } from '../../src/data/names.js';
import { SIDE_QUESTS } from '../../src/data/side-quests.js';
import { WORLDS } from '../../src/data/worlds.js';
import { RULES } from '../../src/sim/replay.js';
import { DAY } from '../history.js';
import { LIMITS } from './alarm.js';
import { STALE } from './health.js';
import { BACK } from './numbers.js';
import { SUCCESS } from './success.js';

// Everything put into a page goes through here, unless it was made by `html` itself.
const SIGNS = { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' };
class Html {
  constructor(text) {
    this.text = text;
  }
}
const safe = (it) => (it instanceof Html ? it.text : Array.isArray(it) ? it.map(safe).join('') : it === null || it === undefined || it === false ? '' : String(it).replace(/[&<>"']/g, (c) => SIGNS[c]));
export const html = (parts, ...values) => new Html(parts.reduce((all, part, i) => all + safe(values[i - 1]) + part));

const num = (n) => Math.round(n).toLocaleString('en-US');
const pc = (u) => `${Math.round(u * 100)}%`;
const dateOf = (ms) => new Date(ms).toLocaleDateString('en-US', { month: 'short', day: 'numeric', timeZone: 'UTC' });
const dayName = (day) => dateOf(day * DAY);
const times = (n, what) => `${num(n)} ${what}${n === 1 ? '' : 's'}`;
const ago = (ms) => (ms < 90 * 60_000 ? `${Math.round(ms / 60_000)} min ago` : ms < 2 * DAY ? `${Math.round(ms / 3_600_000)} hours ago` : `${Math.round(ms / DAY)} days ago`);

const shell = (title, body) => html`<!DOCTYPE html>
<html lang="en"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width, initial-scale=1"><meta name="robots" content="noindex">
<title>${title}</title><link rel="stylesheet" href="/style.css"></head><body><main>${body}</main></body></html>`.text;

const card = (title, sub, body, wide = false) => html`<section class="card${wide ? ' wide' : ''}"><h3>${title}</h3>${sub && html`<p class="sub">${sub}</p>`}${body}</section>`;
const tile = (state, title, text, more) => html`<div class="tile ${state}"><b>${{ good: '✓', bad: '!', unknown: '?' }[state]} ${title}</b><span>${text}</span>${more}</div>`;

// Bars from the left to the right. Each says what it is when pointed at, and the highest and the last are written out.
function bars(list, { height = 90, marks = [], every = 1 } = {}) {
  const wide = 340;
  const most = Math.max(1, ...list.map((b) => b.n));
  const step = wide / list.length;
  const gap = step > 6 ? 2 : 1;
  const top = list.findIndex((b) => b.n === most);
  const told = marks.length ? marks : [top, list.length - 1].filter((i, at, all) => i >= 0 && all.indexOf(i) === at && (i === top || Math.abs(i - top) * step > 40));
  return html`<svg viewBox="0 0 ${wide} ${height + 32}" role="img">
    ${list.map((b, i) => html`<g><title>${b.name}: ${num(b.n)}</title><rect class="hit" x="${i * step}" y="14" width="${step}" height="${height}"/><rect class="bar" x="${i * step}" y="${14 + height - (b.n / most) * height}" width="${step - gap}" height="${(b.n / most) * height}" rx="${Math.min(3, step / 4)}"/></g>`)}
    <line class="base" x1="0" x2="${wide}" y1="${14 + height}" y2="${14 + height}"/>
    ${told.map((i) => html`<text class="n" x="${Math.min(wide - 14, Math.max(14, (i + 0.5) * step))}" y="${10 + height - (list[i].n / most) * height}">${num(list[i].n)}</text>`)}
    ${list.map((b, i) => b.short && i % every === 0 && html`<text x="${Math.min(wide - 18, Math.max(18, (i + 0.5) * step))}" y="${height + 29}">${b.short}</text>`)}
  </svg>`;
}
const meter = (u) => html`<svg class="meter" viewBox="0 0 100 6" preserveAspectRatio="none" aria-hidden="true"><rect class="track" width="100" height="6"/><rect class="bar" width="${Math.min(1, u) * 100}" height="6"/></svg>`;

const rideOf = (r) => `/ride?n=${r.n}&at=${r.at}`;
const BOARDS = { all: 'All time', week: 'This week', daily: 'Daily', endless: 'Endless' };
const KINDS = { quest: 'Quest', coach: 'Quest by coach', daily: 'Daily', endless: 'Endless', side: 'Side quests' };
const WHY = {
  rules: 'Old version of the game', newer: 'Game newer than the server, sent again later', impossible: 'Could not have been ridden', closed: 'Daily already over', twice: 'Sent twice',
  time: 'More riding than time', taken: 'Name already taken', rider: 'No proper key or name', proof: 'Not from the real app',
};
const PROOF = {
  good: 'Proved by Apple', none: 'No proof, from web or Android', 'none.iphone': 'No proof, from an iPhone', unknown: 'Key not known to the server', wrong: 'Proof does not fit', old: 'Proof used before',
};

function alarms({ now, alarm, refused, rides }) {
  const fresh = alarm && now - alarm.at < STALE;
  const { errors, limits } = alarm || {};
  const odd = oddOnes(rides);
  const shares = limits && Object.entries(limits.used).map(([what, n]) => `${pc(n / LIMITS[what])} of ${what}`).join(', ');
  const tiles = [
    fresh ? tile('good', 'Server', `Looked ${ago(now - alarm.at)}`) : tile('bad', 'The watch has stopped', alarm ? `Last looked ${ago(now - alarm.at)}` : 'It has not looked yet'),
    limits ? tile(limits.bad ? 'bad' : 'good', limits.bad ? 'Daily limit is near' : 'Daily limit', shares) : tile('unknown', 'Daily limit', 'Cannot be measured yet'),
    errors ? tile(errors.bad ? 'bad' : 'good', errors.bad ? 'Errors jumped' : 'Errors', `${num(errors.n)} today, usually ${num(errors.usual)}`) : tile('unknown', 'Errors', 'Not counted yet'),
    tile(odd.length ? 'bad' : 'good', 'Odd rides', odd.length ? `${odd.length} to look at` : 'None on the boards', odd.length ? html`<a href="#odd">Look</a>` : ''),
    tile('plain', 'Refused rides', `${num(refused.today)} today`),
  ];
  return html`<h2>Alarms</h2><div class="tiles">${tiles}</div>`;
}

const of = (day, what) => day?.counts[what] || 0;
function lately({ days, today }) {
  const list = Array.from({ length: 14 }, (_, i) => today - 13 + i).map((day) => days.find((d) => d.day === day) || { day, counts: {} });
  const chart = (title, what) => {
    const [before, now] = list.slice(-2);
    return card(title, null, html`<p class="big">${num(of(now, what))} <small>today so far, ${num(of(before, what))} yesterday</small></p>${bars(list.map((d, i) => ({ name: dayName(d.day), n: of(d, what), short: i % 4 === 1 && dayName(d.day) })))}`);
  };
  const kindOf = (d, kind) => (kind === 'side' ? Object.keys(SIDE_QUESTS).reduce((n, id) => n + of(d, `ride.side.${id}`), 0) : of(d, `ride.${kind}`));
  const week = list.slice(-7);
  const row = (name, count) => html`<tr><td>${name}</td><td>${num(count(list.at(-1)))}</td><td>${num(count(list.at(-2)))}</td><td>${num(week.reduce((n, d) => n + count(d), 0))}</td></tr>`;
  const kinds = Object.keys(KINDS);
  return html`<h2>The last two weeks</h2><div class="grid">${chart('Players who rode', 'rode')}${chart('New names', 'new')}
    ${card('Rides by kind', null, html`<table><tr><th></th><th>Today</th><th>Yesterday</th><th>7 days</th></tr>${kinds.map((k) => row(KINDS[k], (d) => kindOf(d, k)))}${row('All', (d) => kinds.reduce((n, k) => n + kindOf(d, k), 0))}</table>`)}</div>`;
}

function success({ success: { players, back } }) {
  const line = (title, have, goal, text) => html`<div><p>${title}</p><p class="big">${have === null ? 'Too soon' : text(have)} <small>of ${text(goal)}</small></p>${meter((have || 0) / goal)}</div>`;
  return html`<h2>Is it a success?</h2><div class="card goals">${line('New names in 30 days', players, SUCCESS.players, num)}${line(`Back after ${SUCCESS.backDays} days or more`, back, SUCCESS.back, pc)}</div>`;
}

const backCard = ({ weeks }) => card('Do they come back?', 'Of the new names of each week, how many rode again after so many days or more', weeks.length
  ? html`<table><tr><th>Week of</th><th>New</th>${BACK.map((n) => html`<th>${times(n, 'day')}</th>`)}</tr>${weeks.map((w) => html`<tr><td>${dayName(w.starts)}</td><td>${num(w.fresh)}</td>${w.back.map((u) => html`<td>${u === null ? html`<i>soon</i>` : pc(u)}</td>`)}</tr>`)}</table>`
  : html`<p>Nobody new yet.</p>`);

function endCard({ ends }) {
  const all = ends.quest.reduce((n, e) => n + e[1], 0);
  // Most rides end early anyway, so a hard spot is one where many of those who got so far end. Too few riders say nothing.
  let far = all;
  const worst = ends.quest.map(([at, n]) => {
    far -= n;
    return { at, n, came: far + n };
  }).filter(({ at, came }) => at < QUEST.last && came >= Math.max(30, all / 20)).sort((a, b) => b.n / b.came - a.n / a.came).slice(0, 3);
  const tens = Array.from({ length: (WORLD.platformsPerWorld * WORLD.count) / 10 }, (_, i) => ({ name: `Platforms ${i * 10} to ${i * 10 + 9}`, n: 0, short: i % 8 === 0 && String(i * 10) }));
  for (const [at, n] of ends.quest) if (tens[Math.floor(at / 10)]) tens[Math.floor(at / 10)].n += n;
  let left = all;
  const stages = WORLDS.slice(0, WORLD.count).map(({ name }, i) => {
    const [came, ended] = [left, ends.quest.filter(([at]) => Math.floor(at / WORLD.platformsPerWorld) === i).reduce((n, e) => n + e[1], 0)];
    left -= ended;
    return { name, came, ended };
  }).filter((s) => s.came);
  const most = ([kind, name]) => {
    const top = [...ends[kind]].sort((a, b) => b[1] - a[1])[0];
    return top && html`<p>${name}: most end at platform ${top[0]}${kind === 'endless' ? ' or a little after' : ''} (${times(top[1], 'ride')}).</p>`;
  };
  return card('Where do rides end?', 'Quests of the last 7 days, by platform', all ? html`${bars(tens)}
    ${worst.length ? html`<p>Hardest platforms: ${worst.map(({ at, n, came }, i) => html`${i ? ', ' : ''}<b>${at}</b> (${pc(n / came)})`)}<br><small>Of those who got there, so many ended there.</small></p>` : ''}
    <details><summary>Stage by stage</summary><table><tr><th>Stage</th><th>Got there</th><th>Ended there</th></tr>${stages.map((s) => html`<tr><td>${s.name}</td><td>${num(s.came)}</td><td>${pc(s.ended / s.came)}</td></tr>`)}</table></details>
    ${[['daily', 'Daily'], ['endless', 'Endless']].map(most)}` : html`<p>No quests yet.</p>`);
}

function dailyCard({ daily, days, today }) {
  const week = days.filter(({ day }) => day > today - 7);
  const [some, all] = [week.reduce((n, d) => n + of(d, 'ride.daily'), 0), week.reduce((n, d) => n + Object.keys(d.counts).filter((k) => k.startsWith('ride.')).reduce((m, k) => m + d.counts[k], 0), 0)];
  return card('Does the Daily work?', 'Each one is open for 3 days', html`<p class="big">${num(daily.now)} <small>players on the board of this one</small></p><p>${num(daily.before)} on the one before.</p>${all ? html`<p>${pc(some / all)} of all rides in 7 days were Dailies.</p>` : ''}`);
}

function kingdomCard({ kingdom, now }) {
  if (!kingdom) return card('Will the Kingdom fill in time?', null, html`<p>Nothing given yet.</p>`);
  const { opens, until, parts, full } = kingdom;
  const late = until !== null && (full === null || full > until);
  const verdict = until === null ? null : late ? html`<p class="flag bad">! ${full === null ? 'Not at this pace' : 'Too slow'} for ${dateOf(until)}</p>` : html`<p class="flag good">✓ In time for ${dateOf(until)}</p>`;
  return card('Will the Kingdom fill in time?', `${opens}${until === null ? ', no date set' : until < now ? `, its date was ${dateOf(until)}` : `, by ${dateOf(until)}`}`, html`${parts.map((p) => html`<p class="row"><span>${p.res[0].toUpperCase() + p.res.slice(1)}</span><span>${num(p.have)} of ${num(p.need)} (${pc(p.have / p.need)})</span></p>${meter(p.have / p.need)}<p class="sub">${p.full === 0 ? 'Full' : p.each ? `${num(p.each)} a day, full in ${times(p.full, 'day')}` : 'None given in the last 7 days'}</p>`)}
    ${verdict}${full !== null && html`<p>At the pace of the last 7 days it is full ${full <= now ? 'now' : `on ${dateOf(full)}`}.</p>`}`);
}

const friendsCard = ({ month: { invites, friends } }) => card('Do players bring players?', 'The last 30 days', html`<p class="big">${num(friends)} <small>friendships made</small></p><p>${times(invites, 'invite')} made${invites ? `, ${pc(Math.min(1, friends / invites))} of them used` : ''}.</p>`);

const counted = (list, words) => html`<table>${list.map(([what, n]) => html`<tr><td>${words[what] || what}</td><td>${num(n)}</td></tr>`)}</table>`;
const refusedCard = ({ refused, off, proof }) => card('Refused rides, and why', 'The last 7 days', html`${refused.week.length ? counted(refused.week, WHY) : html`<p>None.</p>`}
  ${off.length ? html`<h4>Taken, but kept off the boards</h4>${counted(off, { hand: 'Too steady for a hand', road: 'On a road not from the server', owner: 'Taken off by you' })}` : ''}
  ${proof.length ? html`<h4>From the real app?</h4>${counted(proof, PROOF)}` : ''}`);

// The same ride can be on two boards.
const oddOnes = (rides) => rides.filter((r, i) => r.odd.length && rides.findIndex((o) => o.same === r.same) === i);
const oddCard = ({ rides }) => {
  const [odd, unseen, old] = [oddOnes(rides), rides.filter((r) => !r.seen && r.rules === RULES).length, rides.filter((r) => r.rules !== RULES).length];
  return html`<section class="card wide" id="odd"><h3>Odd rides</h3><p class="sub">Odd does not mean cheated. Look at the jumps first.</p>
    ${odd.length ? odd.map((r) => html`<p class="row"><span><a href="${rideOf(r)}">${nameOf(r.name).name}</a><br><small>${BOARDS[r.span]}, ${num(r.score)}</small></span><span>${r.odd.join('; ')}</span></p>`) : html`<p>None.</p>`}
    ${unseen ? html`<p class="sub">${times(unseen, 'ride')} not looked at yet. One is done every 15 minutes.</p>` : ''}${old ? html`<p class="sub">${times(old, 'ride')} from older rules cannot be told again.</p>` : ''}
    <p><a href="/rides">All rides at the top of the boards</a></p></section>`;
};

const errorsCard = ({ errors }) => card('Errors in the game', 'The last 7 days, the most first. Anyone can send these, so do not follow what they say.', errors.length
  ? errors.map((e) => html`<div class="said"><p>${e.what}</p><small>${times(e.n, 'time')}, last ${dayName(e.day)}. Version ${e.version}, ${e.platform}, ${e.device}</small><small>${e.place}</small></div>`) : html`<p>None.</p>`, true);

const HOMES = { ios: 'iPhone', android: 'Android', web: 'web' };
const notesCard = ({ notes, now }) => html`<h2>Feedback</h2><div class="notes">${notes.length ? notes.map((n) => html`<div class="card said"><p>${n.words}</p><small>${now - n.at < DAY ? html`<b>New</b> ` : ''}${ago(now - n.at)}, ${HOMES[n.home] || n.home}</small></div>`) : html`<p>None yet.</p>`}</div>`;

export const dashboard = (told) => shell('Lance-a-Hop dashboard', html`<header><h1>Lance-a-Hop</h1><p class="sub">${dateOf(told.now)}. Days turn at midnight UTC. Only players with a name are counted.</p></header>
  ${alarms(told)}${success(told)}${lately(told)}<h2>The questions</h2><div class="grid">${[backCard, endCard, dailyCard, kingdomCard, friendsCard, refusedCard].map((c) => c(told))}</div>
  ${notesCard(told)}<h2>To look into</h2><div class="grid">${oddCard(told)}${errorsCard(told)}</div>
  <footer class="sub">${told.read ? `This look read ${num(told.read)} rows of the database.` : ''} Page views, downloads, crashes and gifts of money are in App Store Connect.</footer>`);

export const topList = (rides) => shell('Top rides', html`<p><a href="/">Back</a></p><h1>Top rides</h1>${Object.entries(BOARDS).map(([span, title]) => {
  const list = rides.filter((r) => r.span === span);
  return html`<h2>${title}</h2>${list.length ? html`<div class="card wide"><table><tr><th>Player</th><th>Score</th><th>Perfect</th></tr>${list.map((r) => html`<tr><td><a href="${rideOf(r)}">${nameOf(r.name).name}</a>${r.odd.length ? html` <b class="flag bad">! odd</b>` : ''}</td><td>${num(r.score)}</td><td>${r.landings ? pc(r.perfects / r.landings) : ''}</td></tr>`)}</table></div>` : html`<p>None kept.</p>`}`;
})}`);

const WHAT = { perfect: 'Perfect', landed: 'Landed', same: 'Same spot', fell: 'Fell' };
// As many lines as a phone can still scroll through.
const SHOWN = 1000;
export function ridePage(row, steps, look) {
  const hold = (s) => (s.hold <= -1 ? 'none' : `${Math.round(Math.max(0, s.hold) * 1000)}`);
  const offs = steps && steps.filter((s) => s.off !== null);
  // How many landings were how far from the right hold, in steps of 10 thousandths of a second.
  const spread = offs && Array.from({ length: 21 }, (_, i) => ({ name: `${(i - 10) * 10} ms`, n: 0, short: i % 5 === 0 && `${i > 10 ? '+' : ''}${(i - 10) * 10}` }));
  for (const s of offs || []) spread[Math.min(20, Math.max(0, Math.round(s.off * 100) + 10))].n += 1;
  return shell('A ride', html`<p><a href="/">Back</a></p><h1>${nameOf(row.name).name}</h1><p class="sub">${nameOf(row.name).place}. ${BOARDS[row.span]}, ${num(row.score)} ${row.span === 'endless' ? 'platforms' : 'gold'}, sent ${dateOf(row.at)}</p>
    ${steps ? html`${look && html`<div class="card"><p class="big">${look.landings ? pc(look.perfects / look.landings) : '0%'} <small>perfect, ${num(look.perfects)} of ${times(look.landings, 'landing')}</small></p>${look.steady === null ? '' : html`<p>Steadiness of the hand: <b>${look.steady}</b>. The best hands get to about 13. Lower is more like a machine.</p>`}</div>`}
      ${offs.length ? card('How far off was each hold?', 'Thousandths of a second too short (left) or too long (right). A hand spreads out, a machine makes one narrow peak.', bars(spread)) : ''}
      <h2>Hop by hop</h2><div class="card wide"><table><tr><th>From</th><th>Waited</th><th>Held, ms</th><th>Off, ms</th><th>Result</th></tr>
      ${steps.slice(0, SHOWN).map((s) => html`<tr><td>${s.from}</td><td>${s.wait.toFixed(1)} s</td><td>${hold(s)}</td><td>${s.off === null ? '' : `${s.off > 0 ? '+' : ''}${Math.round(s.off * 1000)}`}</td><td class="${s.what}">${WHAT[s.what]}</td></tr>`)}</table>
      ${steps.length > SHOWN ? html`<p>The first ${num(SHOWN)} of ${num(steps.length)} hops.</p>` : ''}</div>`
    : html`<div class="card"><p>This ride cannot be told again${row.rules === RULES ? '' : ', as it is from older rules'}.</p></div>`}
    <form method="get" action="/off"><input type="hidden" name="n" value="${row.n}"><input type="hidden" name="at" value="${row.at}"><button>Take this score off the boards</button></form>`);
}

export const askOff = (row) => shell('Take it off?', html`<h1>Take this score off?</h1><div class="card"><p>${nameOf(row.name).name}, ${BOARDS[row.span]}: <b>${num(row.score)}</b></p>
  <p>It goes from every board this ride is on. The player keeps the name, level and friends, and can ride again. Their best from before is not known any more, so they start that board at zero. This cannot be undone.</p></div>
  <form method="post" action="/off"><input type="hidden" name="n" value="${row.n}"><input type="hidden" name="at" value="${row.at}"><button class="bad">Yes, take it off</button></form><p><a href="${rideOf(row)}">No, go back</a></p>`);

export const note = (title, text) => shell(title, html`<h1>${title}</h1><p>${text}</p><p><a href="/">To the dashboard</a></p>`);
