// Makes the upright videos for the pages, 1080 x 1920, from real play, one for each song of the film. `npm run dev -- --port 5199` must be running. From the repo root:
//   node art/tools/video/film.mjs quest            one film of films.mjs, or several names, or `all`
//   node art/tools/video/film.mjs quest --only=0,card   films only these scenes again, and keeps the rest of the last time
//   node art/tools/video/film.mjs quest --quick    the same at 10 pictures a second, to look at
// Needs Chrome and ffmpeg (FFMPEG, or the path below). Songs and films lie in OUT, outside the repo.
import { execFile } from 'node:child_process';
import { promisify } from 'node:util';
import { copyFileSync, existsSync, mkdirSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { S, browser, sleep } from '../store/cdp.mjs';
import { openGame, setOut } from '../store/pilot.mjs';
import { FILMS, SONGS } from './films.mjs';
const run = promisify(execFile), FFMPEG = process.env.FFMPEG || 'C:/Dev/tools/ffmpeg/bin/ffmpeg.exe', OUT = process.env.OUT || 'C:/Dev/lance-a-hop-marketing';
const asked = process.argv.slice(2).filter((a) => !a.startsWith('--')), names = asked[0] === 'all' ? Object.keys(FILMS) : asked, quick = process.argv.includes('--quick');
const only = process.argv.find((a) => a.startsWith('--only='))?.slice(7).split(',');
const FPS = quick ? 10 : 60, LOOK = { width: 432, height: 768, dpr: 2.5, early: readFileSync('art/tools/video/clock.js', 'utf8') };
const SOUND = readFileSync('art/tools/video/sound.js', 'utf8'), FONT = readFileSync('src/assets/fonts/grenze-gotisch-latin-700-normal.woff2').toString('base64');
const ZOOM = [1.25, 1.35, 50, 55];
mkdirSync(`${OUT}/videos`, { recursive: true });
copyFileSync('art/paintings/app-icon.jpg', `${S}/shots/app-icon.jpg`);
// Apple's own badge, as Apple gives it: never drawn by us, turned or moved. Until it is there, plain words stand in its place.
const BADGE = 'art/store/app-store-badge.svg';
if (existsSync(BADGE)) copyFileSync(BADGE, `${S}/shots/badge.svg`);

// The Grail is never shown: Camelot is without its beacon, and no film rides to the end.
// The counters are only made clear, as the game still reads where they are. What flies to them would miss its place in a closer picture.
const LOOKS = `@font-face{font-family:FilmT;src:url(data:font/woff2;base64,${FONT})}
#crest,#to-map,#hud-score,#riders,#track,#purse,#stage-sign,#intro,#found,#won,#flyers,#village .back,#village .page-head,#village .works,.grail-town{opacity:0!important}
#film-words{position:fixed;left:16px;right:16px;top:104px;z-index:99999;text-align:center;font:700 50px/1.04 FilmT;color:#fff3d0;-webkit-text-stroke:7px #2b1a0c;paint-order:stroke fill;text-shadow:0 3px 14px rgba(0,0,0,.55);pointer-events:none}
#film-white{position:fixed;inset:0;z-index:99998;background:#fff;opacity:0;pointer-events:none}`;
const card = ({ title, line, when }) => `<!doctype html><meta charset=utf-8><meta name=viewport content="width=device-width,initial-scale=1"><style>@font-face{font-family:T;src:url(data:font/woff2;base64,${FONT})}*{margin:0;box-sizing:border-box}
body{width:432px;height:768px;overflow:hidden;position:relative;background:#fff}
.b{position:absolute;inset:0;background:url(app-icon.jpg) 30% center/auto 100%;animation:z 6s linear both;transform-origin:40% 45%}@keyframes z{from{transform:scale(1)}to{transform:scale(1.07)}}
.w{position:absolute;inset:0;background:#fff;animation:w .7s ease-out both}@keyframes w{to{opacity:0}}
h1,p{position:absolute;left:0;right:0;text-align:center;font-family:T;font-weight:700;color:#fff3d0;-webkit-text-stroke:8px #2b1a0c;paint-order:stroke fill;text-shadow:0 4px 12px rgba(0,0,0,.4)}
h1{top:84px;font-size:74px;line-height:1;animation:d .5s .1s cubic-bezier(.2,1.4,.4,1) both}p{top:160px;font-size:31px;animation:d .5s .5s ease-out both}p+p{top:556px;font-size:42px;line-height:1.05;animation:none}img{position:absolute;z-index:1;left:50%;top:572px;width:232px;margin-left:-116px}small{position:absolute;left:0;right:0;bottom:22px;text-align:center;font:10px/1.3 sans-serif;color:#fff;text-shadow:0 1px 3px #000}
@keyframes d{from{opacity:0;transform:scale(.8)}to{opacity:1;transform:none}}</style><div class=b></div><h1>${title}</h1><p>${line}</p>${existsSync(BADGE) ? '<img src=badge.svg>' : `<p>${when}</p>`}<small>Apple, the Apple logo and App Store are trademarks of Apple Inc.</small><div class=w></div>`;

let port = +process.env.PORT || 9360;
// Every scene has a Chrome of its own, and LANES of them are filmed at once.
const LANES = 5, waiting = []; let busy = 0;
const lane = async (job) => { if (busy >= LANES) await new Promise((go) => waiting.push(go)); else busy++; try { return await job(); } finally { if (waiting.length) waiting.shift()(); else busy--; } };
await Promise.all(names.map(async (name) => {
  const film = FILMS[name], dir = `${S}/film-${name}`, songs = Object.entries(film.songs).map(([id, m]) => ({ id, file: SONGS[id], ...m })), logs = only ? JSON.parse(readFileSync(`${dir}/logs.json`, 'utf8')) : [];
  if (!only) rmSync(dir, { recursive: true, force: true });
  for (const m of songs) rmSync(`${dir}/${m.id}`, { recursive: true, force: true });
  mkdirSync(dir, { recursive: true });
  // Each scene is filmed once, as long as the song that asks for most of it.
  const long = (i) => Math.max(...songs.map((m) => m.cuts[i + 1] - m.cuts[i]));
  const roll = async (t, i, each = () => '') => {
    await t.js('if(!film.held) film.hold(); film.from=performance.now()');
    for (let n = 0, all = Math.ceil(long(i) * FPS) + 1; n < all; n++) {
      // The pilot presses more finely than ten times a second.
      await t.js(`for(let k=0;k<${60 / FPS};k++) film.step(${1000 / 60}); ${each(n / FPS, n / all)}`);
      const r = await t.send('Page.captureScreenshot', { format: 'jpeg', quality: 95 });
      writeFileSync(`${dir}/${i}-${n}.jpg`, Buffer.from(r.result.data, 'base64'));
    }
  };
  const scene = async (s, i) => {
    const b = await browser(port++), t = await openGame(b, s.kind, s.arg, LOOK), [z0, z1, x, y] = s.zoom || ZOOM;
    await t.js(`const {Audio}=await import('/src/audio/audio.js'); let deep=0;
      const SKIP=['constructor','begin','unlock','tryNow','wake','suspend','resume','setMusic','setSound','setLevels'];
      for(const k of Object.getOwnPropertyNames(Audio.prototype)){ const d=Object.getOwnPropertyDescriptor(Audio.prototype,k); if(typeof d.value!=='function'||SKIP.includes(k)) continue;
        Audio.prototype[k]=function(...a){ if(film.held&&!deep){ film.log.push(k==='cue'?[film.at(),a[0],[]]:[film.at(),k,a]); } deep++; try{return d.value.apply(this,a)}finally{deep--} } }
      document.head.insertAdjacentHTML('beforeend',${JSON.stringify(`<style>${LOOKS}</style>`)}); document.body.insertAdjacentHTML('beforeend',${JSON.stringify(`<div id="film-white"></div><div id="film-words" style="opacity:0;${s.size ? `font-size:${s.size}px` : ''}">${s.words || ''}</div>`)});
      Object.assign(lah.store,{joustLearned:true,slideTold:true,twistsTold:Object.assign([],{includes:()=>true})});
      ${s.hero ? `lah.store.hero='${s.hero}'; lah.store.party=['${s.hero}'];` : `lah.store.party=['lance'];`}
      lah.view.renderer.setPixelRatio(${(LOOK.dpr * z1).toFixed(2)}); dispatchEvent(new Event('resize'));`);
    if (s.kind === 'camelot') { await t.js(`const {BUILDINGS}=await import('/src/data/heroes.js'); lah.store.tier=${s.arg}; lah.store.built=BUILDINGS.filter(b=>!b.grail&&b.tier<=${s.arg}).map(b=>b.id)`); await t.press('#to-village'); await sleep(2500); } else { await setOut(t, s.kind); await sleep(300); }
    await t.js(`film.hold(); for(let k=0;k<${Math.round((s.lead || 0) * 60)};k++){ film.step(1000/60); if(k%20===0) await 0; } film.log=[];`);
    const what = s.kind === 'camelot' ? '#village' : '#stage';
    await roll(t, i, (u, part) => {
      const show = s.same ? 1 : Math.min(1, u / 0.25);
      return `window.miss=${s.miss !== undefined && u >= s.miss}; {const q=(x)=>document.querySelector(x).style, w=q('#film-words'), c=q('${what}'); w.opacity=${show.toFixed(3)}; w.transform='scale(${(0.88 + 0.12 * show + 0.01 * u).toFixed(4)})';
        c.transformOrigin='${x}% ${y}%'; c.transform='scale(${(z0 + (z1 - z0) * part).toFixed(4)})'; q('#film-white').opacity=${s.white ? Math.max(0, Math.min(1, (u - s.white) / 0.6)).toFixed(3) : 0};}`;
    });
    logs[i] = [[0, 'setWorld', [s.kind === 'road' ? s.arg - 1 : 0]], ...(await t.js('return film.log'))];
    console.log(name, i, s.kind, s.arg || '', await t.js('return JSON.stringify([lah.sim.mode, lah.sim.cur, lah.side?.run?.mode, window.pilotError])'));
    b.close();
  };
  const ending = async (i) => {
    writeFileSync(`${S}/shots/card-${name}.html`, card(film.card));
    const b = await browser(port++), t = await b.tab(`file:///${S}/shots/card-${name}.html`, LOOK); await sleep(1200);
    await t.js('document.getAnimations().forEach(a=>{a.currentTime=0})'); await roll(t, i);
    logs[i] = [];
    b.close();
  };
  const shoots = [...film.scenes.map((s, i) => () => scene(s, i)), () => ending(film.scenes.length)].filter((f, i) => !only || only.includes(i === film.scenes.length ? 'card' : `${i}`));
  await Promise.all(shoots.map(lane));
  writeFileSync(`${dir}/logs.json`, JSON.stringify(logs));
  await Promise.all(songs.map(({ id, file, from, cuts }) => lane(async () => {
    const end = cuts.at(-1), log = logs.flatMap((l, i) => l.filter((e) => e[0] < cuts[i + 1] - cuts[i]).map(([at, k, a]) => [cuts[i] + at, k, a])).sort((p, q) => p[0] - q[0]);
    const b = await browser(port++), a = await b.tab('http://localhost:5199/src/audio/tunes.js'); await sleep(800);
    await a.js(SOUND); const sound = await a.js(`return makeSound(${JSON.stringify(log)}, ${end})`);
    b.close();
    if (sound.wrong.length) console.log(name, id, 'sound', sound.wrong.join(' | '));
    writeFileSync(`${dir}/${id}.pcm`, Buffer.from(sound.pcm, 'base64'));
    mkdirSync(`${dir}/${id}`);
    for (let f = 0, all = Math.round(end * FPS); f < all; f++) {
      const i = cuts.findLastIndex((c) => Math.round(c * FPS) <= f);
      copyFileSync(`${dir}/${i}-${f - Math.round(cuts[i] * FPS)}.jpg`, `${dir}/${id}/${String(f).padStart(5, '0')}.jpg`);
    }
    const out = `${OUT}/videos/${name}${songs.length > 1 ? `-${id}` : ''}${quick ? '-quick' : ''}.mp4`;
    // The song leads, and the game's own sounds lie under it.
    await run(FFMPEG, ['-y', '-v', 'error', '-framerate', `${FPS}`, '-i', `${dir}/${id}/%05d.jpg`, '-f', 's16le', '-ar', '48000', '-ac', '2', '-i', `${dir}/${id}.pcm`, '-ss', `${from}`, '-i', `${OUT}/music/${file}`,
      '-filter_complex', `[1:a]volume=0.3[g];[2:a]aresample=48000,afade=t=in:d=0.08[m];[m][g]amix=inputs=2:duration=first:normalize=0,loudnorm=I=-15:TP=-1.5,atrim=0:${end},afade=t=out:st=${end - 0.4}:d=0.4,aresample=48000[a];[0:v]scale=1080:1920:in_range=pc:out_range=tv,format=yuv420p[v]`,
      '-map', '[v]', '-map', '[a]', '-t', `${end}`, '-c:v', 'libx264', '-crf', '18', '-preset', 'medium', '-colorspace', 'bt709', '-c:a', 'aac', '-b:a', '192k', '-movflags', '+faststart', out]);
    console.log(name, id, `${end} s`, out);
  })));
}));
process.exit();
