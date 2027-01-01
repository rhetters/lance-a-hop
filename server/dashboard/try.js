// The dashboard on this computer, with made-up numbers: `node server/dashboard/try.js`, then open the address it prints. It stands in for
// Cloudflare Access too. At /stranger the same page is asked for without a sign-in.
import { createServer } from 'node:http';
import { watch } from './alarm.js';
import { serve } from './index.js';
import { asker } from './numbers.js';
import { ENV, emptyDatabase, fill, pretendAccess } from './pretend.js';
import { lookOn } from './rides.js';

const PORT = 8790;
const db = await emptyDatabase();
await fill(db, Date.now());
const ask = asker(db);
const usage = async () => Response.json({ data: { viewer: { accounts: [{ workersInvocationsAdaptive: [{ sum: { requests: 38_200 } }], d1AnalyticsAdaptiveGroups: [{ sum: { rowsRead: 912_000, rowsWritten: 41_500 } }] }] } } });
await watch(ask, { ACCOUNT: 'pretend', USAGE_TOKEN: 'pretend' }, Date.now(), usage);
for (let i = 0; i < 40; i++) await lookOn(ask);
const { get, sign } = await pretendAccess();

createServer(async (req, res) => {
  const stranger = req.url === '/stranger';
  const body = [];
  for await (const part of req) body.push(part);
  const headers = { ...(req.headers.origin && { origin: req.headers.origin }), ...(!stranger && { 'cf-access-jwt-assertion': await sign(Date.now()) }) };
  const request = new Request(`http://${req.headers.host}${stranger ? '/' : req.url}`, { method: req.method, headers, ...(body.length && { body: Buffer.concat(body) }) });
  const answer = await serve(request, { ...ENV, DB: db }, Date.now(), get);
  res.writeHead(answer.status, Object.fromEntries(answer.headers)).end(await answer.text());
}).listen(PORT, '127.0.0.1', () => console.log(`http://localhost:${PORT}`));
