// The line to a race while it lasts. A phone that loses it, or was away for a moment, finds its way back by itself.
import { RACE } from '../data/race.js';
import { HOME } from './board.js';

// Milliseconds. A word now and then keeps the line open, and tells when it is dead.
const BEAT = 25_000;
const DEAF = 6000;
const TRIES = [200, 700, 1500, 2500, 4000, 5000, 6000];

// `hear` is given all that the server says, and `lost` when the line goes, or for good.
// `kind` is what whoever opens it has chosen to race on.
export function joinRace(code, { boardKey, boardName, hero, kind }, hear) {
  let ws = null;
  let done = false;
  let tries = 0;
  let timer = 0;
  let beat = 0;
  let deaf = 0;

  function open() {
    clearTimeout(timer);
    const mine = new WebSocket(`${HOME.replace(/^http/, 'ws')}/race/${code}`);
    ws = mine;
    // One that never opens is given up like one that fell silent.
    listen(mine);
    mine.onopen = () => mine.send(JSON.stringify({ t: 'join', rules: RACE.rules, key: boardKey, name: boardName, hero, kind }));
    mine.onmessage = ({ data }) => {
      if (mine !== ws || done) return;
      clearTimeout(deaf);
      if (data === 'pong') return;
      const message = JSON.parse(data);
      if (message.t === 'you') {
        tries = 0;
        // It may have been changed since.
        kind = undefined;
      }
      if (message.t === 'sorry') stop();
      hear(message);
    };
    mine.onclose = () => {
      if (mine === ws && !done) again();
    };
  }

  function listen(mine) {
    clearTimeout(deaf);
    deaf = setTimeout(() => {
      if (mine !== ws || done) return;
      ws = null;
      mine.close();
      again();
    }, DEAF);
  }

  function again() {
    ws = null;
    clearTimeout(deaf);
    clearTimeout(timer);
    const wait = TRIES[tries];
    tries += 1;
    if (wait === undefined) {
      stop();
      hear({ t: 'lost', forGood: true });
      return;
    }
    hear({ t: 'lost' });
    timer = setTimeout(open, wait);
  }

  function ask() {
    if (ws?.readyState !== WebSocket.OPEN) return;
    ws.send('ping');
    listen(ws);
  }

  function stop() {
    done = true;
    clearTimeout(timer);
    clearTimeout(deaf);
    clearInterval(beat);
    document.removeEventListener('visibilitychange', seen);
    ws?.close();
  }

  // The phone may have cut the line while the game was out of sight, without a word.
  function seen() {
    if (!document.hidden) ask();
  }

  document.addEventListener('visibilitychange', seen);
  beat = setInterval(ask, BEAT);
  open();

  return {
    get open() {
      return ws?.readyState === WebSocket.OPEN;
    },

    // Not kept for later: whoever comes back tells everything again.
    say(message) {
      if (ws?.readyState === WebSocket.OPEN) ws.send(JSON.stringify(message));
    },
    leave() {
      this.say({ t: 'leave' });
      stop();
    },
  };
}
