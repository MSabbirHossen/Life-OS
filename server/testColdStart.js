// Opening the app sends several requests at once. While the first one is still
// connecting to the database, the others must wait for it, not fail with 503.
//   node server/testColdStart.js
//   DB_DELAY_MS=230 node server/testColdStart.js   (a database on another continent)
import net from 'node:net';
import { MongoMemoryServer } from 'mongodb-memory-server';

const roundTripMs = Number(process.env.DB_DELAY_MS || 60);
const mongod = await MongoMemoryServer.create();
const { port } = new URL(mongod.getUri());

// Sits between the server and the disposable database and holds back every message.
let refuse = false;
const later = (from, to) => {
  from.on('data', (data) => setTimeout(() => !to.destroyed && to.write(data), roundTripMs / 2));
  from.on('close', () => to.destroy());
  from.on('error', () => to.destroy());
};
const proxy = net.createServer((client) => {
  if (refuse) return client.destroy();
  const db = net.connect(Number(port), '127.0.0.1');
  later(client, db);
  later(db, client);
});
await new Promise((resolve) => proxy.listen(0, '127.0.0.1', resolve));

process.env.VERCEL = '1';
process.env.MONGODB_URI = `mongodb://127.0.0.1:${proxy.address().port}/coldstart`;
process.env.JWT_SECRET = 'cold-start-test-secret-0123456789abcdef0123456789abcdef';

const { default: mongoose } = await import('mongoose');
const { default: app } = await import('./server.js');
const { connectDB } = await import('./config/db.js');
const { User } = await import('./models/User.js');
const { default: jwt } = await import('jsonwebtoken');

let failed = 0;
const check = (ok, text) => {
  console.log(`${ok ? '✓' : '✗'} ${text}`);
  if (!ok) failed += 1;
};

const server = await new Promise((resolve) => {
  const s = app.listen(0, '127.0.0.1', () => resolve(s));
});
const base = `http://127.0.0.1:${server.address().port}/api`;

try {
  await connectDB();
  const user = await User.create({ name: 'Cold', email: 'cold@example.com', passwordHash: 'x' });
  const headers = { Authorization: `Bearer ${jwt.sign({ id: user._id, v: 0 }, process.env.JWT_SECRET)}` };
  const paths = ['/auth/profile', '/sync', '/dashboard/summary', '/islamic/fasts', '/calendar/events?from=2026-12-01&to=2026-12-31', '/fasting'];
  const open = async () => {
    const start = Date.now();
    const statuses = await Promise.all(paths.map((path) => fetch(base + path, { headers }).then((r) => r.status)));
    return { statuses, ms: Date.now() - start };
  };

  await mongoose.disconnect();
  const cold = await open();
  check(cold.statuses.every((s) => s === 200), `requests sent together on a cold start all succeed (${cold.statuses.join(', ')}; ${cold.ms} ms)`);
  const warm = await open();
  check(warm.statuses.every((s) => s === 200), `and again once connected (${warm.ms} ms)`);

  await mongoose.disconnect();
  refuse = true;
  const tries = await Promise.allSettled([connectDB(), connectDB()]);
  check(tries.every((t) => t.status === 'rejected'), 'when the database cannot be reached, every waiting request is told');
  refuse = false;
  check(await connectDB().then(() => mongoose.connection.readyState === 1, () => false), 'and the next request connects again');
} finally {
  server.close();
  await mongoose.disconnect();
  proxy.close();
  await mongod.stop();
}
process.exit(failed ? 1 : 0);
