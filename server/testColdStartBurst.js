// After a long break nothing is running, and Vercel starts a copy of the server for each
// of the requests the app sends at once. Together they must not swamp the small database.
//   node server/testColdStartBurst.js
import net from 'node:net';
import http from 'node:http';
import { fork } from 'node:child_process';
import { fileURLToPath } from 'node:url';

const COMMAND_MS = 10; // the free Atlas database takes about 100 commands a second
const MOST_MS = 4000; // with the setup at every start it takes more than 10 seconds
const PATHS = [
  '/auth/profile', '/sync', '/sync/preferences', '/dashboard/summary', '/calendar/events?from=2026-12-01&to=2026-12-31',
  '/islamic/reads', '/islamic/fasts', '/islamic/fasts/summary', '/islamic/salah?date=2026-12-28', '/fasting',
];

// One copy of the server, behind the same handler as on Vercel.
const serve = async () => {
  const { default: handler } = await import('../api/index.js');
  const server = http.createServer(handler);
  await new Promise((resolve) => server.listen(0, '127.0.0.1', resolve));
  process.send(server.address().port);
};

const run = async () => {
  const { MongoMemoryServer } = await import('mongodb-memory-server');
  const { default: mongoose } = await import('mongoose');
  const { default: jwt } = await import('jsonwebtoken');
  const mongod = await MongoMemoryServer.create();
  const { port } = new URL(mongod.getUri());

  // Sits between the servers and the disposable database and lets one command through at a time.
  let free = 0;
  let commands = 0;
  const proxy = net.createServer((client) => {
    const db = net.connect(Number(port), '127.0.0.1');
    let rest = Buffer.alloc(0);
    client.on('data', (data) => {
      rest = Buffer.concat([rest, data]);
      // Every message starts with its own length.
      while (rest.length >= 4 && rest.length >= rest.readInt32LE(0)) {
        const message = rest.subarray(0, rest.readInt32LE(0));
        rest = rest.subarray(message.length);
        free = Math.max(free, Date.now()) + COMMAND_MS;
        commands += 1;
        setTimeout(() => !db.destroyed && db.write(message), free - Date.now());
      }
    });
    db.on('data', (data) => !client.destroyed && client.write(data));
    client.on('close', () => db.destroy());
    db.on('close', () => client.destroy());
    client.on('error', () => {});
    db.on('error', () => {});
  });
  await new Promise((resolve) => proxy.listen(0, '127.0.0.1', resolve));

  const secret = 'cold-start-burst-test-secret-0123456789abcdef0123456789abcdef';
  await mongoose.connect(`${mongod.getUri()}burst`);
  const { User } = await import('./models/User.js');
  const user = await User.create({ name: 'Burst', email: 'burst@example.com', passwordHash: 'x' });
  await mongoose.disconnect();
  const headers = { Authorization: `Bearer ${jwt.sign({ id: user._id, v: 0 }, secret)}` };

  const copies = await Promise.all(PATHS.map(async () => {
    const child = fork(fileURLToPath(import.meta.url), ['serve'], {
      silent: true,
      env: {
        ...process.env,
        VERCEL: '1',
        MONGODB_URI: `mongodb://127.0.0.1:${proxy.address().port}/burst?directConnection=true`,
        JWT_SECRET: secret,
      },
    });
    const at = await new Promise((resolve, reject) => {
      child.once('message', resolve);
      child.once('exit', (code) => reject(new Error(`a server stopped with code ${code}`)));
    });
    return { child, base: `http://127.0.0.1:${at}/api` };
  }));

  let failed = 0;
  const check = (ok, text) => {
    console.log(`${ok ? '✓' : '✗'} ${text}`);
    if (!ok) failed += 1;
  };

  try {
    commands = 0;
    const start = Date.now();
    // The phone asks for permission first, as its page has another address than the server.
    const asked = await Promise.all(PATHS.map((path, i) =>
      fetch(copies[i].base + path, {
        method: 'OPTIONS',
        headers: { Origin: 'https://localhost', 'Access-Control-Request-Method': 'GET', 'Access-Control-Request-Headers': 'authorization' },
      })
    ));
    const askedMs = Date.now() - start;
    check(asked.every((r) => r.status === 204 && r.headers.get('access-control-allow-origin') === 'https://localhost'), 'the app gets permission from every copy');
    check(commands === 0, `and that needs no database (${commands} commands, ${askedMs} ms)`);
    check(asked.every((r) => Number(r.headers.get('access-control-max-age')) >= 600), 'the phone may remember the permission');

    const statuses = await Promise.all(PATHS.map((path, i) => fetch(copies[i].base + path, { headers }).then((r) => r.status)));
    const ms = Date.now() - start;
    check(statuses.every((s) => s === 200), `every first request succeeds (${statuses.join(', ')})`);
    check(ms < MOST_MS, `${copies.length} copies starting together answer in time (${ms} ms, ${commands} commands)`);
  } finally {
    copies.forEach(({ child }) => child.kill('SIGKILL'));
    proxy.close();
    await mongod.stop();
  }
  process.exit(failed ? 1 : 0);
};

if (process.argv[2] === 'serve') await serve();
else await run();
