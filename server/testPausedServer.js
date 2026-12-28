// Vercel pauses the server when nobody uses it, and its database connections can die
// meanwhile. The first requests afterwards must not wait for those dead connections.
//   node server/testPausedServer.js
import net from 'node:net';
import { fork } from 'node:child_process';
import { fileURLToPath } from 'node:url';

const PAUSE_MS = 12000; // longer than maxIdleTimeMS in config/db.js
const MOST_MS = 2000; // with dead connections it takes more than 6 seconds

// The server itself runs in a second process, so that it can be paused.
const serve = async () => {
  const { default: mongoose } = await import('mongoose');
  const { default: app } = await import('./server.js');
  const { connectDB } = await import('./config/db.js');
  const { User } = await import('./models/User.js');
  const { default: jwt } = await import('jsonwebtoken');

  const server = await new Promise((resolve) => {
    const s = app.listen(0, '127.0.0.1', () => resolve(s));
  });
  await connectDB();
  const user = await User.create({ name: 'Paused', email: 'paused@example.com', passwordHash: 'x' });
  const headers = { Authorization: `Bearer ${jwt.sign({ id: user._id, v: 0 }, process.env.JWT_SECRET)}` };
  const paths = ['/auth/profile', '/sync', '/dashboard/summary', '/islamic/fasts', '/calendar/events?from=2026-12-01&to=2026-12-31', '/fasting', '/workout-plan', '/body-metrics'];

  process.on('message', async () => {
    const readyState = mongoose.connection.readyState;
    const start = Date.now();
    const statuses = await Promise.all(
      paths.map((path) => fetch(`http://127.0.0.1:${server.address().port}/api${path}`, { headers }).then((r) => r.status))
    );
    process.send({ statuses, ms: Date.now() - start, readyState });
  });
  // Setting up the indexes keeps the connections busy for about a second after a start.
  await Promise.all(mongoose.modelNames().map((name) => mongoose.model(name).init()));
  process.send('ready');
};

const run = async () => {
  const { MongoMemoryServer } = await import('mongodb-memory-server');
  const mongod = await MongoMemoryServer.create();
  const { port } = new URL(mongod.getUri());

  // Sits between the server and the disposable database. A dead connection stays open
  // but passes nothing on, as when a router has forgotten it.
  const links = [];
  const proxy = net.createServer((client) => {
    const db = net.connect(Number(port), '127.0.0.1');
    const link = { dead: false };
    links.push(link);
    for (const [from, to] of [[client, db], [db, client]]) {
      from.on('data', (data) => !link.dead && !to.destroyed && to.write(data));
      from.on('close', () => !link.dead && to.destroy());
      from.on('error', () => {});
    }
  });
  await new Promise((resolve) => proxy.listen(0, '127.0.0.1', resolve));

  const child = fork(fileURLToPath(import.meta.url), ['serve'], {
    env: {
      ...process.env,
      VERCEL: '1',
      MONGODB_URI: `mongodb://127.0.0.1:${proxy.address().port}/paused`,
      JWT_SECRET: 'paused-server-test-secret-0123456789abcdef0123456789abcdef',
    },
  });
  const answer = () => new Promise((resolve, reject) => {
    const ended = (code) => reject(new Error(`the server stopped with code ${code}`));
    child.once('exit', ended);
    child.once('message', (message) => {
      child.off('exit', ended);
      resolve(message);
    });
  });
  const open = () => {
    const result = answer();
    child.send('open');
    return result;
  };

  let failed = 0;
  const check = (ok, text) => {
    console.log(`${ok ? '✓' : '✗'} ${text}`);
    if (!ok) failed += 1;
  };
  const fine = ({ statuses }) => statuses.every((s) => s === 200);

  try {
    await answer();
    const before = await open();
    check(fine(before), `the app's first requests succeed (${before.ms} ms)`);

    child.kill('SIGSTOP');
    await new Promise((resolve) => setTimeout(resolve, PAUSE_MS));
    const cut = links.length;
    links.forEach((link) => { link.dead = true; });
    child.kill('SIGCONT');

    const after = await open();
    check(cut > 1 && after.readyState === 1, `${cut} connections died during the pause, and the server has not noticed`);
    check(fine(after) && after.ms < MOST_MS, `the first requests after a pause do not wait for them (${after.statuses.join(', ')}; ${after.ms} ms)`);
    const again = await open();
    check(fine(again) && again.ms < MOST_MS, `and neither do the next ones (${again.ms} ms)`);
  } finally {
    child.kill('SIGKILL');
    proxy.close();
    await mongod.stop();
  }
  process.exit(failed ? 1 : 0);
};

if (process.argv[2] === 'serve') await serve();
else await run();
