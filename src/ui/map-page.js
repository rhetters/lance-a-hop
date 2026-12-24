// The painted map. During a quest it shows how far the player has come. On the menu it is where the coach
// is hired, to begin a quest at a stage reached before.
import { art } from '../assets/art.js';
import { SPOTS } from './map-spots.js';
import { tok } from './parts.js';

const $ = (id) => document.getElementById(id);

export function createMap(el, handlers) {
  const go = $('map-back');
  let coach = null;

  // A touch anywhere on the open map puts it away, but not one on a stage or on a button.
  el.map.addEventListener('click', () => handlers.onMapBack());
  go.addEventListener('click', (e) => {
    if (!coach) return;
    e.stopPropagation();
    if (!go.disabled) handlers.onCoach(coach.stage);
  });

  function open(on) {
    el.map.hidden = !on;
    el.app.classList.toggle('on-map', on);
  }

  function draw({ stage, heroId, farthest, names }, pick) {
    const land = $('map-land');
    land.style.backgroundImage = `url("${art('map')}")`;
    land.replaceChildren(...SPOTS.map(([x, y], i) => {
      const at = document.createElement(pick && i <= farthest ? 'button' : 'div');
      at.className = i === stage ? 'spot is-here' : i > farthest ? 'spot is-ahead' : 'spot';
      at.style.left = `${x}%`;
      at.style.top = `${y}%`;
      const number = document.createElement('b');
      number.textContent = String(i + 1);
      at.append(number);
      if (i <= farthest) {
        const label = document.createElement('span');
        label.textContent = names[i];
        at.append(label);
        if (pick) {
          at.type = 'button';
          at.addEventListener('click', (e) => {
            e.stopPropagation();
            pick(i);
          });
        }
      }
      if (i === stage) {
        const img = document.createElement('img');
        img.src = art(`hero-${heroId}`);
        img.alt = '';
        at.append(img);
      }
      return at;
    }));
  }

  function choose(stage) {
    coach.stage = stage;
    const { fare, enough } = coach.stops[stage];
    draw({ ...coach, farthest: coach.stops.length - 1 }, choose);
    $('map-title').textContent = `Stage ${stage + 1} \u00b7 ${coach.names[stage]}`;
    $('map-line').textContent = !stage ? 'Begin on foot, for the Champions' : enough ? 'The coach will take thee there' : 'Thy purse is too light';
    go.replaceChildren(...(stage ? [String(fare), tok('gold')] : ['Quest']));
    go.disabled = !enough;
  }

  return {
    // The way so far: the hero on the stone of the stage they are in, and the names of all the stages
    // ever reached.
    show(model) {
      coach = null;
      open(!!model);
      if (!model) return;
      $('map-title').textContent = `Stage ${model.stage + 1} \u00b7 ${model.name}`;
      $('map-line').replaceChildren(model.line, tok(model.goal));
      $('map-close').hidden = true;
      go.textContent = 'Resume';
      go.disabled = false;
      draw(model);
    },

    showCoach(model) {
      coach = { ...model };
      open(true);
      $('map-close').hidden = false;
      choose(model.stage);
    },
  };
}
