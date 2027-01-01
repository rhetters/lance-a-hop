// The painted map. During a quest it shows how far the player has come. On the menu it is where the coach
// is hired, to begin a quest at a stage reached before.
import { art } from '../assets/art.js';
import { SPOTS } from './map-spots.js';
import { DAILY } from '../data/dailies.js';
import { gem, tok } from './parts.js';

const $ = (id) => document.getElementById(id);

export function createMap(el, handlers) {
  const go = $('map-back');
  let coach = null;

  // A touch anywhere on the open map puts it away, but not one on a stage or on a button.
  el.map.addEventListener('click', () => {
    if (!coach?.pick) return void handlers.onMapBack();
    open(false);
    coach.back();
  });
  go.addEventListener('click', (e) => {
    if (!coach) return;
    e.stopPropagation();
    if (coach.pick) {
      open(false);
      coach.pick(coach.stage);
    } else if (!go.disabled) handlers.onCoach(coach.stage);
  });

  $('map-daily').addEventListener('click', (e) => {
    e.stopPropagation();
    if (coach.dailyOpen) return void handlers.onDaily();
    tell('Daily Challenge', 'Unlocks at level', gem(DAILY.level));
    $('map-deal').textContent = 'Achievements give XP';
  });
  $('daily-wants').append(gem(DAILY.level));

  $('map-endless').addEventListener('click', (e) => {
    // In the middle of a ride it is only part of the map.
    if (!coach) return;
    e.stopPropagation();
    if (coach.endlessOpen) return void handlers.onEndless();
    tell('Endless Mode', 'Find the Holy Grail', tok('grail'));
    $('map-deal').textContent = 'The road goes on from there';
  });

  // What is still locked says why on the board below, and there is nothing to set out on.
  function tell(title, ...line) {
    $('map-title').textContent = title;
    $('map-line').replaceChildren(...line);
    $('map-deal').textContent = '';
    go.style.visibility = 'hidden';
  }

  function open(on) {
    el.map.hidden = !on;
    el.app.classList.toggle('on-map', on);
    // What the coach is paid with stays in sight.
    el.app.classList.toggle('on-coach', on && !!coach && !coach.pick);
  }

  // The stone of every stage the purse is enough for is golden. `opened` is a stage to tell the player they have unlocked.
  function draw({ stage, stops, heroId, farthest, names, opened, beyond }, pick) {
    $('map-endless').querySelector('img')?.remove();
    if (beyond) {
      const img = document.createElement('img');
      img.src = art(`hero-${heroId}`);
      img.alt = '';
      $('map-endless').append(img);
    }
    $('map-land').style.backgroundImage = `url("${art('map')}")`;
    $('map-spots').replaceChildren(...SPOTS.map(([x, y], i) => {
      const at = document.createElement(pick ? 'button' : 'div');
      at.className = i === stage ? 'spot is-here' : 'spot';
      at.classList.toggle('is-ahead', i > farthest);
      at.classList.toggle('is-paid', !!stops[i]?.enough);
      at.style.left = `${x}%`;
      at.style.top = `${y}%`;
      const number = document.createElement('b');
      number.textContent = String(i + 1);
      at.append(number);
      if (i <= farthest) {
        const label = document.createElement('span');
        label.textContent = names[i];
        at.append(label);
      } else {
        const lock = document.createElement('i');
        lock.className = 'lock';
        at.append(lock);
      }
      if (pick) {
        at.type = 'button';
        at.addEventListener('click', (e) => {
          e.stopPropagation();
          pick(i);
        });
      }
      if (i === stage && i <= farthest) {
        const img = document.createElement('img');
        img.src = art(`hero-${heroId}`);
        img.alt = '';
        at.append(img);
      }
      if (opened && i === opened) {
        const banner = document.createElement('em');
        // To whichever side has the room.
        banner.className = x < 50 ? 'to-right' : '';
        // The hero on the Village stands where the banner of the River would go.
        if (i === 1 && stage === 0) banner.className = 'above';
        const small = document.createElement('small');
        small.textContent = "You've unlocked";
        banner.append(small, `the ${names[i]}`);
        at.append(banner);
        at.classList.add('is-new');
      }
      return at;
    }));
  }

  // The full fare is crossed out beside what the coach asks of this party.
  function price({ full, fare }) {
    const was = document.createElement('s');
    was.textContent = String(full);
    return [...(fare < full ? [was] : []), String(fare), tok('gold')];
  }

  function choose(stage) {
    coach.stage = stage;
    draw({ ...coach, farthest: coach.stops.length - 1 }, choose);
    coach.opened = 0;
    if (coach.pick) {
      $('map-title').textContent = `Stage ${stage + 1} \u00b7 ${coach.names[stage]}`;
      $('map-line').textContent = coach.lines[stage];
      $('map-deal').textContent = '';
      return;
    }
    // No amount of gold opens a stage the player has not come to on their own.
    const stop = coach.stops[stage];
    go.style.visibility = stop ? '' : 'hidden';
    $('map-deal').textContent = stop && stage ? `Party level \u00b7 ${coach.off}% off` : '';
    if (!stop) {
      $('map-title').textContent = `Stage ${stage + 1}`;
      $('map-line').textContent = 'Reach it on foot first';
      go.disabled = true;
      return;
    }
    const { enough } = stop;
    $('map-title').textContent = `Stage ${stage + 1} \u00b7 ${coach.names[stage]}`;
    $('map-line').textContent = !stage ? 'Counts for the leaderboard' : enough ? 'The coach will take you there' : 'You need more gold';
    go.replaceChildren(...(stage ? price(stop) : ['Begin']));
    go.disabled = !enough;
  }

  return {
    // The way so far: the hero on the stone of the stage they are in, and the names of all the stages
    // ever reached.
    show(model) {
      coach = null;
      open(!!model);
      if (!model) return;
      $('map-title').textContent = model.beyond ? model.name : `Stage ${model.stage + 1} \u00b7 ${model.name}`;
      $('map-line').replaceChildren(model.line, ...(model.goal ? [tok(model.goal)] : []));
      $('map-deal').textContent = '';
      $('map-close').hidden = true;
      $('map-daily').hidden = true;
      $('map-endless').hidden = !model.beyond;
      $('map-endless').classList.remove('is-locked');
      go.textContent = 'Resume';
      go.disabled = false;
      go.style.visibility = '';
      draw(model);
    },

    // Every stage is open to a race. `pick` is told which, and `back` that it is to be none.
    showRaces(model) {
      if (!model) return void open(false);
      coach = { ...model, stage: 0, stops: model.names.map(() => ({ enough: true })) };
      open(true);
      $('map-close').hidden = false;
      $('map-daily').hidden = true;
      $('map-endless').hidden = true;
      go.textContent = 'Race';
      go.disabled = false;
      go.style.visibility = '';
      choose(0);
    },

    showCoach(model) {
      coach = { ...model };
      open(true);
      $('map-close').hidden = false;
      $('map-daily').hidden = false;
      $('map-endless').hidden = false;
      $('map-endless').classList.toggle('is-locked', !model.endlessOpen);
      $('map-daily').classList.toggle('is-locked', !model.dailyOpen);
      $('map-daily').querySelector('small').hidden = !model.newDaily;
      choose(model.stage);
    },
  };
}
