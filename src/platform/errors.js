// Tells the leaderboard's server when something in the game breaks, so that it can be mended. No name and no player goes along.
// main.js brings this in before all else, so that it also hears what breaks at the start.
import { App } from '@capacitor/app';
import { Capacitor } from '@capacitor/core';
import { HOME } from './board.js';
import { inApp } from './home.js';
import { createReports } from './reports.js';

async function version() {
  if (!inApp) return 'web';
  const { version: number, build } = await App.getInfo();
  return `${number} (${build})`.slice(0, 20);
}

// The kind of device as the browser tells it to every site, and the size of its screen.
const device = () => `${(navigator.userAgent.match(/\(([^)]*)\)/)?.[1] ?? '').slice(0, 105)}, ${window.screen.width}x${window.screen.height}`;

async function post(report) {
  const body = JSON.stringify({ version: await version(), platform: Capacitor.getPlatform(), device: device(), ...report });
  const res = await fetch(`${HOME}/error`, { method: 'POST', body, keepalive: true, signal: AbortSignal.timeout(8000) });
  return res.status !== 404;
}

const report = createReports(post, () => navigator.onLine !== false);
window.addEventListener('error', (e) => report(e.error ?? e.message, `${e.filename}:${e.lineno}:${e.colno}`));
window.addEventListener('unhandledrejection', (e) => report(e.reason));
