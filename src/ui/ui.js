// TEMPORARY LAYOUT. The final UI layout is being designed separately (spec Section 16).
// This module only provides the required data and behaviour with a minimal arrangement.

const $ = (id) => document.getElementById(id);

export function createUI(handlers) {
  const el = {
    score: $('score'),
    streak: $('streak'),
    streakValue: $('streak-value'),
    pause: $('pause'),
    intro: $('intro'),
    results: $('results'),
    rWorld: $('r-world'),
    rScore: $('r-score'),
    rBest: $('r-best'),
    rStreak: $('r-streak'),
    again: $('again'),
    toSettings: $('to-settings'),
    pausePanel: $('pause-panel'),
    resume: $('resume'),
    restart: $('restart'),
    settings: $('settings'),
    sound: $('opt-sound'),
    music: $('opt-music'),
    reset: $('opt-reset'),
    confirm: $('reset-confirm'),
    confirmYes: $('reset-yes'),
    confirmNo: $('reset-no'),
    back: $('settings-back'),
    debug: $('debug'),
  };

  let shownScore = -1;
  let shownStreak = -1;

  const show = (node, on) => {
    node.hidden = !on;
  };

  el.again.addEventListener('click', () => handlers.onAgain());
  el.pause.addEventListener('click', () => handlers.onPause());
  el.resume.addEventListener('click', () => handlers.onResume());
  el.restart.addEventListener('click', () => handlers.onRestart());
  el.toSettings.addEventListener('click', () => {
    show(el.results, false);
    show(el.settings, true);
    show(el.confirm, false);
    show(el.reset, true);
  });
  el.back.addEventListener('click', () => {
    show(el.settings, false);
    show(el.results, true);
  });
  el.sound.addEventListener('click', () => handlers.onSound());
  el.music.addEventListener('click', () => handlers.onMusic());
  el.reset.addEventListener('click', () => {
    show(el.reset, false);
    show(el.confirm, true);
    el.confirmNo.focus();
  });
  el.confirmNo.addEventListener('click', () => {
    show(el.confirm, false);
    show(el.reset, true);
  });
  el.confirmYes.addEventListener('click', () => {
    handlers.onReset();
    show(el.confirm, false);
    show(el.reset, true);
  });

  return {
    setScore(n) {
      if (n === shownScore) return;
      el.score.textContent = String(n);
      if (shownScore >= 0 && n > shownScore) {
        el.score.classList.remove('bump');
        void el.score.offsetWidth;
        el.score.classList.add('bump');
      }
      shownScore = n;
    },
    setStreak(n, rally) {
      const v = n >= 2 ? n : 0;
      el.streak.classList.toggle('rally', !!rally);
      if (v === shownStreak) return;
      shownStreak = v;
      show(el.streak, v >= 2);
      el.streakValue.textContent = String(v);
    },
    setInk(ink) {
      document.documentElement.style.setProperty('--ink', ink);
    },
    showHud(on) {
      el.pause.hidden = !on;
    },
    showIntro(on) {
      show(el.intro, on);
    },
    showResults({ world, score, best, topStreak, isBest }) {
      el.rWorld.textContent = world;
      el.rScore.textContent = String(score);
      el.rBest.textContent = String(best);
      el.rStreak.textContent = String(topStreak);
      el.results.classList.toggle('is-best', isBest);
      show(el.settings, false);
      show(el.results, true);
      el.pause.hidden = true;
    },
    hidePanels() {
      show(el.results, false);
      show(el.settings, false);
      show(el.pausePanel, false);
      el.pause.hidden = false;
    },
    showPause(on) {
      show(el.pausePanel, on);
      el.pause.hidden = on;
    },
    setOptions({ sound, music }) {
      el.sound.setAttribute('aria-pressed', String(sound));
      el.sound.querySelector('.state').textContent = sound ? 'On' : 'Off';
      el.music.setAttribute('aria-pressed', String(music));
      el.music.querySelector('.state').textContent = music ? 'On' : 'Off';
    },
    debug(text) {
      el.debug.hidden = false;
      el.debug.textContent = text;
    },
  };
}
