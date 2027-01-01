// What is told of an error, and how often. errors.js sends it.
const MOST = 3;
// Said by browsers when nothing is broken, or when they will not say what is.
const NOTHING = /^Script error|ResizeObserver loop|AbortError/;

// Addresses without the site, and without what follows a # or ?, where a friend's code could be. No code of a race and no player's key either.
const tidy = (text, most) => String(text ?? '').replace(/[?#][^\s:)]*/g, '').replace(/\brace\/\w+/g, 'race').replace(/\b[0-9a-f]{32}\b/gi, '').replace(/\b[a-z]+:\/\/[^/\s]*\//g, '').trim().slice(0, most);

// What went wrong and where, in short. `reason` is most often an Error, but anything can be thrown.
export function describe(reason, place = '') {
  const said = reason?.message ?? reason;
  const what = tidy(reason?.name && reason.name !== 'Error' ? `${reason.name}: ${said}` : said, 200);
  // Some browsers begin the stack with the message again.
  const lines = String(reason?.stack ?? '').split('\n').map((l) => l.trim()).filter((l) => /^at |@|:\d+:\d+/.test(l));
  return { what, where: tidy(lines.slice(0, 3).join(' | ') || place, 300) };
}

// Gives what to call with each error. `send` says whether the server wants any more. Each kind goes once, and only a few in all:
// one that is lost is not sent again.
export function createReports(send, online = () => true) {
  const told = new Set();
  let closed = false;
  return async (reason, place) => {
    try {
      const report = describe(reason, place);
      const kind = `${report.what} ${report.where}`;
      if (closed || !report.what || NOTHING.test(report.what) || told.size >= MOST || told.has(kind) || !online()) return;
      told.add(kind);
      if (!(await send(report))) closed = true;
    } catch { /* an error about an error helps nobody */ }
  };
}
