// Shows the server that a ride comes from the real app, with Apple's App Attest. What is sent, and how the server checks it, is in
// docs/phone-apps.md. Wherever this does not work the ride goes without it.
import { registerPlugin } from '@capacitor/core';
import { Preferences } from '@capacitor/preferences';
import { onIPhone } from './home.js';

const KEPT = 'lance-a-hop.attest';
// A ride waits no longer than this for its signature, in milliseconds.
const PATIENCE = 8000;
// After a no it is left alone for this long.
const REST = 10 * 60 * 1000;

// `phone` is our plugin in ios/App/App/AttestPlugin.swift, `memory` keeps a text, and `ask` calls the server.
export function createProver({ phone, memory, ask, patience = PATIENCE }) {
  // { id, rider, known }: the key's name, whose it is, and whether the server has it.
  let key;
  // Apple counts the keys each phone makes, so there is one new one at most each time the game runs.
  let made = false;
  // Until when it is no use to try.
  let rest = 0;

  async function keep(value) {
    key = value;
    await memory.set(value ? JSON.stringify(value) : '');
  }

  async function recall() {
    try {
      key = JSON.parse(await memory.get()) || null;
    } catch {
      key = null;
    }
  }

  // Makes a key and has Apple and the server vouch for it. True once that is done.
  async function ready(rider) {
    if (key === undefined) await recall();
    if (key?.known && key.rider === rider) return true;
    if (Date.now() < rest) return false;
    if (!(await phone.supported()).yes) {
      rest = Infinity;
      return false;
    }
    const { challenge, missing } = await ask('/challenge', { key: rider });
    if (typeof challenge !== 'string') {
      // A server from before all this. Without a connection the ride waits too, and both are tried again with the next one.
      if (missing) rest = Date.now() + REST;
      return false;
    }
    if (key?.rider !== rider) {
      if (made) return false;
      made = true;
      await keep({ id: (await phone.make()).id, rider, known: false });
    }
    let attestation;
    try {
      ({ attestation } = await phone.attest({ id: key.id, challenge }));
    } catch (e) {
      rest = Date.now() + REST;
      // Apple wants the same key again when it is only busy, and a new one after anything else.
      if (e?.code !== 'busy') await keep(null);
      return false;
    }
    const { ok } = await ask('/attest', { key: rider, id: key.id, challenge, attestation });
    if (ok) {
      await keep({ ...key, known: true });
      return true;
    }
    rest = Date.now() + REST;
    // Whether an answer that was lost had been a yes is not known, so that key is given up too: it can be vouched for only once.
    await keep(null);
    return false;
  }

  async function sign(text, rider) {
    if (!(await ready(rider))) return null;
    const { id } = key;
    try {
      const { assertion } = await phone.sign({ id, text });
      return assertion ? { id, assertion } : null;
    } catch (e) {
      // The phone no longer has it: the game was put on anew, or came over from another phone.
      if (e?.code === 'gone') await keep(null);
      return null;
    }
  }

  let working = null;
  return {
    // The signature for `text`, or null. Never throws, and never takes longer than `patience`.
    async prove(text, rider) {
      // One that took too long may still be at it.
      if (working) return null;
      let timer;
      working = sign(text, rider).catch(() => null).finally(() => {
        working = null;
      });
      const late = new Promise((done) => {
        timer = setTimeout(done, patience, null);
      });
      const proof = await Promise.race([working, late]);
      clearTimeout(timer);
      return proof;
    },

    // The server does not know the key any more.
    async forget() {
      await keep(null).catch(() => {});
    },
  };
}

// The text to send for `body`: with a proof behind it, which is over all that stands before it.
export function withProof(text, proof) {
  return proof ? `${text.slice(0, -1)},"proof":${JSON.stringify(proof)}}` : text;
}

const nobody = { prove: async () => null, forget: async () => {} };

export const proverFor = (ask) => (onIPhone
  ? createProver({
    phone: registerPlugin('Attest'),
    memory: {
      get: async () => (await Preferences.get({ key: KEPT })).value,
      set: (value) => Preferences.set({ key: KEPT, value }),
    },
    ask,
  })
  : nobody);
