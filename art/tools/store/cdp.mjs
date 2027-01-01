// Drives a hidden Chrome on this computer, to take pictures of the game. All it makes goes to `lance-shots` in the temp folder: inside the project, Chrome's files would crash the dev server.
import { spawn } from 'node:child_process';
import { mkdirSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
export const S = join(tmpdir(), 'lance-shots').replaceAll('\\', '/');
mkdirSync(`${S}/shots`, { recursive: true });
export const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
export async function browser(port) {
  const p = spawn('C:/Program Files/Google/Chrome/Application/chrome.exe', ['--headless=new', `--remote-debugging-port=${port}`, `--user-data-dir=${S}/prof${port}`, '--no-first-run', '--mute-audio', '--autoplay-policy=no-user-gesture-required', '--use-angle=d3d11', '--enable-gpu', 'about:blank'], { stdio: 'ignore' });
  for (let i = 0; i < 50; i++) { try { await fetch(`http://127.0.0.1:${port}/json/version`); break; } catch { await sleep(200); } }
  return {
    async tab(url, { width = 440, height = 956, dpr = 3, early = '' } = {}) {
      const t = await (await fetch(`http://127.0.0.1:${port}/json/new?about:blank`, { method: 'PUT' })).json();
      const ws = new WebSocket(t.webSocketDebuggerUrl); await new Promise((r) => (ws.onopen = r));
      let id = 0; const wait = new Map();
      ws.onmessage = (m) => { const d = JSON.parse(m.data); if (d.id) { wait.get(d.id)(d); wait.delete(d.id); } };
      const send = (method, params = {}) => new Promise((r) => { wait.set(++id, r); ws.send(JSON.stringify({ id, method, params })); });
      await send('Page.enable');
      await send('Emulation.setDeviceMetricsOverride', { width, height, deviceScaleFactor: dpr, mobile: true });
      await send('Emulation.setTouchEmulationEnabled', { enabled: true });
      if (early) await send('Page.addScriptToEvaluateOnNewDocument', { source: early });
      await send('Page.navigate', { url });
      const js = async (e) => { const r = await send('Runtime.evaluate', { expression: `(async()=>{${e}})()`, awaitPromise: true, returnByValue: true }); if (r.result?.exceptionDetails) console.log('ERR', r.result.exceptionDetails.exception?.description?.slice(0, 300)); return r.result?.result?.value; };
      const shot = async (name) => { const r = await send('Page.captureScreenshot', { format: 'png' }); writeFileSync(`${S}/shots/${name}.png`, Buffer.from(r.result.data, 'base64')); };
      const press = async (sel) => js(`const b=document.querySelector(${JSON.stringify(sel)}); if(b){b.click();return true}`);
      return { js, shot, press, send };
    },
    close() { p.kill(); },
  };
}
