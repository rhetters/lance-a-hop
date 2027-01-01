// Makes the upright videos for the pages, 1080 x 1920, from real play. `npm run dev -- --port 5199` must be running. From the repo root:
//   node art/tools/video/film.mjs quest            one film of films.mjs, or several names
//   node art/tools/video/film.mjs quest --quick    the same at 10 pictures a second, to look at
// Needs Chrome and ffmpeg (FFMPEG, or the path below). Films go to OUT, outside the repo.
import { execFileSync } from 'node:child_process';
import { copyFileSync, mkdirSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { S, browser, sleep } from '../store/cdp.mjs';
import { openGame, setOut } from '../store/pilot.mjs';
import { FILMS } from './films.mjs';
const FFMPEG = process.env.FFMPEG || 'C:/Dev/tools/ffmpeg/bin/ffmpeg.exe', OUT = process.env.OUT || 'C:/Dev/lance-a-hop-marketing/videos';
const names = process.argv.slice(2).filter((a) => !a.startsWith('--')), quick = process.argv.includes('--quick');
const FPS = quick ? 10 : 60, LOOK = { width: 432, height: 768, dpr: 2.5, early: readFileSync('art/tools/video/clock.js', 'utf8') };
const SOUND = readFileSync('art/tools/video/sound.js', 'utf8');
mkdirSync(OUT, { recursive: true });
for (const [from, to] of [['src/assets/fonts/grenze-gotisch-latin-700-normal.woff2', 'title.woff2'], ['art/paintings/app-icon.jpg', 'app-icon.jpg']]) copyFileSync(from, `${S}/shots/${to}`);
const FONT = Buffer.from(readFileSync('src/assets/fonts/grenze-gotisch-latin-700-normal.woff2')).toString('base64');

// The words over the play: the store page's letters, cream with a dark edge, so that they read on any ground.
// The counters are only made clear, as the coins still fly to them.
const WORDS = `#crest,#to-map,#hud-score,#riders,#track,#purse,#stage-sign,#intro,#found,#won{opacity:0!important}
@font-face{font-family:FilmT;src:url(data:font/woff2;base64,${FONT})}
#film-words{position:fixed;left:24px;right:24px;top:104px;z-index:99999;text-align:center;font:700 46px/1.04 FilmT;color:#fff3d0;-webkit-text-stroke:7px #2b1a0c;paint-order:stroke fill;text-shadow:0 3px 10px rgba(0,0,0,.45);pointer-events:none}`;
const card = ({ title, line }) => `<!doctype html><meta charset=utf-8><meta name=viewport content="width=device-width,initial-scale=1"><style>@font-face{font-family:T;src:url(title.woff2)}*{margin:0;box-sizing:border-box}
body{width:432px;height:768px;overflow:hidden;position:relative;background:#7db2e0}
.b{position:absolute;inset:0;background:url(app-icon.jpg) 30% center/auto 100%;animation:z 6s linear both;transform-origin:40% 45%}@keyframes z{from{transform:scale(1)}to{transform:scale(1.07)}}
h1,p{position:absolute;left:0;right:0;text-align:center;font-family:T;font-weight:700;color:#fff3d0;-webkit-text-stroke:8px #2b1a0c;paint-order:stroke fill;text-shadow:0 4px 12px rgba(0,0,0,.4)}
h1{top:92px;font-size:74px;line-height:1;animation:d .45s cubic-bezier(.2,1.4,.4,1) both}p{top:560px;font-size:36px;line-height:1.1;animation:d .45s .35s cubic-bezier(.2,1.4,.4,1) both}
@keyframes d{from{opacity:0;transform:scale(.8)}to{opacity:1;transform:none}}</style><div class=b></div><h1>${title}</h1><p>${line}</p>`;

let port = 9360;
for (const name of names) {
  const film = FILMS[name], dir = `${S}/film-${name}`, log = [];
  rmSync(dir, { recursive: true, force: true }); mkdirSync(dir, { recursive: true });
  let begun = 0;
  const roll = async (t, seconds, words, from) => {
    let n = Math.round(from * FPS);
    await t.js('if(!film.held) film.hold(); film.from=performance.now()');
    for (let i = 0, all = Math.round(seconds * FPS); i < all; i++) {
      const u = i / FPS, show = Math.min(1, u / 0.2, (seconds - u) / 0.15);
      // The game takes no more than 0.1 s at a time, and its pilot presses more finely than that.
      await t.js(`for(let k=0;k<${quick ? 6 : 1};k++) film.step(${1000 / 60}); ${words ? `{const w=document.querySelector('#film-words'); w.style.opacity=${show.toFixed(3)}; w.style.transform='scale(${(0.9 + 0.1 * show).toFixed(3)})';}` : ''}`);
      const r = await t.send('Page.captureScreenshot', { format: 'jpeg', quality: 95 });
      writeFileSync(`${dir}/${String(n++).padStart(5, '0')}.jpg`, Buffer.from(r.result.data, 'base64'));
    }
  };
  // Every scene has a Chrome of its own, and four are filmed at once.
  const scene = async (s, from) => {
    const b = await browser(port++), t = await openGame(b, s.kind, s.arg, LOOK);
    await t.js(`const {Audio}=await import('/src/audio/audio.js'); let deep=0;
      const SKIP=['constructor','begin','unlock','tryNow','wake','suspend','resume','setMusic','setSound','setLevels'];
      for(const k of Object.getOwnPropertyNames(Audio.prototype)){ const d=Object.getOwnPropertyDescriptor(Audio.prototype,k); if(typeof d.value!=='function'||SKIP.includes(k)) continue;
        Audio.prototype[k]=function(...a){ if(film.held&&!deep){ film.log.push(k==='cue'?[film.at(),a[0],[]]:[film.at(),k,a]); } deep++; try{return d.value.apply(this,a)}finally{deep--} } }
      document.head.insertAdjacentHTML('beforeend',${JSON.stringify(`<style>${WORDS}${film.hide || ''}${s.hide || ''}</style>`)}); document.body.insertAdjacentHTML('beforeend',${JSON.stringify(`<div id="film-words" style="opacity:0">${s.words || ''}</div>`)});`);
    await t.js(`Object.assign(lah.store,{joustLearned:true,slideTold:true,twistsTold:Object.assign([],{includes:()=>true})})`);
    await setOut(t, s.kind);
    await sleep(300);
    await t.js(`film.hold(); for(let k=0;k<${Math.round(s.lead * 0.06)};k++){ film.step(1000/60); if(k%20===0) await 0; } film.log=[];`);
    await roll(t, s.long, true, from);
    log.push([from, 'setWorld', [s.kind === 'last' ? 9 : s.kind === 'road' ? s.arg - 1 : 0]], ...(await t.js('return film.log')).map(([at, k, a]) => [from + at, k, a]));
    console.log(name, s.kind, await t.js('return JSON.stringify([lah.sim.mode, lah.sim.cur, lah.side?.run?.mode, window.pilotError])'));
    b.close();
  };
  const ending = async (from) => {
    writeFileSync(`${S}/shots/card-${name}.html`, card(film.card));
    const b = await browser(port++), t = await b.tab(`file:///${S}/shots/card-${name}.html`, LOOK); await sleep(1200);
    await t.js('document.getAnimations().forEach(a=>{a.currentTime=0})'); await roll(t, film.card.long, false, from);
    log.push([from + 0.05, 'tucket', []]);
    b.close();
  };
  const shoots = film.scenes.map((s) => { const from = begun; begun += s.long; return () => scene(s, from); });
  const last = begun; shoots.push(() => ending(last)); begun += film.card.long;
  await Promise.all([0, 1, 2, 3].map(async () => { while (shoots.length) await shoots.shift()(); }));
  log.sort((x, y) => x[0] - y[0]);
  const b = await browser(port++);
  const a = await b.tab('http://localhost:5199/src/audio/tunes.js'); await sleep(800);
  await a.js(SOUND); const sound = await a.js(`return makeSound(${JSON.stringify(log.filter((e) => e[0] < begun))}, ${begun})`);
  b.close();
  console.log(name, 'sound', sound.samples.join(' '), sound.wrong.join(' | '));
  writeFileSync(`${dir}/sound.pcm`, Buffer.from(sound.pcm, 'base64'));
  execFileSync(FFMPEG, ['-y', '-v', 'error', '-framerate', `${FPS}`, '-i', `${dir}/%05d.jpg`, '-f', 's16le', '-ar', '48000', '-ac', '2', '-i', `${dir}/sound.pcm`, '-af', `loudnorm=I=-15:TP=-1.5,afade=t=out:st=${begun - 0.5}:d=0.5`, '-ar', '48000',
    '-vf', 'scale=1080:1920:in_range=pc:out_range=tv,format=yuv420p', '-c:v', 'libx264', '-crf', '18', '-preset', 'medium', '-colorspace', 'bt709', '-c:a', 'aac', '-b:a', '192k', '-movflags', '+faststart', `${OUT}/${name}${quick ? '-quick' : ''}.mp4`]);
  console.log(name, `${begun} s`, `${OUT}/${name}${quick ? '-quick' : ''}.mp4`);
}
process.exit();
