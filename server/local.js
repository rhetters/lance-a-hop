// The leaderboard on this computer, for trying things out: npm run board
// Everything is forgotten when it stops. Also gives the tests their database.
import { createServer } from 'node:http';
import { readFileSync } from 'node:fs';
import { DatabaseSync } from 'node:sqlite';
import { pathToFileURL } from 'node:url';
import { handle } from './board.js';

const PORT = 8787;

// Just as much of Cloudflare's D1 as the server uses.
export function localDatabase() {
  const db = new DatabaseSync(':memory:');
  db.exec(readFileSync(new URL('./schema.sql', import.meta.url), 'utf8'));
  return {
    prepare: (sql) => ({
      bind: (...values) => {
        const query = db.prepare(sql);
        return {
          first: async () => query.get(...values) ?? null,
          all: async () => ({ results: query.all(...values) }),
          run: async () => query.run(...values),
        };
      },
    }),
  };
}

if (import.meta.url === pathToFileURL(process.argv[1]).href) {
  const db = localDatabase();
  createServer(async (req, res) => {
    const chunks = [];
    for await (const chunk of req) chunks.push(chunk);
    const body = req.method === 'POST' ? Buffer.concat(chunks) : undefined;
    const answer = await handle(new Request(`http://localhost${req.url}`, { method: req.method, body }), db);
    res.writeHead(answer.status, Object.fromEntries(answer.headers));
    res.end(await answer.text());
  }).listen(PORT, () => console.log(`Leaderboard on http://localhost:${PORT}`));
}
