// The database for the tests, in memory. To try things out, `npm run board` runs the whole server on this computer.
import { readFileSync } from 'node:fs';
import { DatabaseSync } from 'node:sqlite';

// Just as much of Cloudflare's D1 as the server uses.
export function localDatabase() {
  const db = new DatabaseSync(':memory:');
  db.exec(readFileSync(new URL('./schema.sql', import.meta.url), 'utf8'));
  return {
    async batch(queries) {
      db.exec('BEGIN');
      for (const query of queries) await query.run();
      db.exec('COMMIT');
    },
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
