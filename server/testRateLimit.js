// The sign-in limit must count each visitor apart on Vercel, and a made-up header must not
// get around it. Uses a disposable local database, never the one in server/.env.
//   node server/testRateLimit.js
import http from 'node:http';
import { fork } from 'node:child_process';
import { fileURLToPath } from 'node:url';

const SIGN_IN = '/api/auth/login';

let failures = 0;
const check = (ok, text) => {
  if (!ok) failures += 1;
  console.log(`${ok ? '✓' : '✗'} ${text}`);
};

// Starts the app the way it runs in one place: on Vercel, or on a developer's machine.
const start = async (onVercel) => {
  const { useIsolatedTestDatabase } = await import('./testHelpers/testDatabase.js');
  const cleanUp = await useIsolatedTestDatabase();
  process.env.JWT_SECRET = 'rate-limit-test-secret-0123456789abcdef0123456789abcdef';
  process.env.PORT = '0'; // the app's own listener takes any free port
  if (onVercel) process.env.VERCEL = '1';

  // The limiter reports a wrong proxy setting through console.error or console.warn
  const limiterErrors = [];
  for (const level of ['error', 'warn']) {
    const print = console[level];
    console[level] = (...args) => {
      const code = args.map((arg) => arg?.code || String(arg)).join(' ').match(/ERR_ERL_\w+/);
      if (code) limiterErrors.push(code[0]);
      else print(...args);
    };
  }

  const { default: app } = await import('./server.js');
  const { connectDB } = await import('./config/db.js');
  await connectDB();
  const server = await new Promise((resolve) => {
    const s = app.listen(0, '127.0.0.1', () => resolve(s));
  });

  const signIn = (headers = {}) => new Promise((resolve, reject) => {
    const req = http.request({
      host: '127.0.0.1',
      port: server.address().port,
      path: SIGN_IN,
      method: 'POST',
      headers: { 'Content-Type': 'application/json', ...headers },
    }, (res) => {
      res.resume();
      res.on('end', () => resolve({
        status: res.statusCode,
        limit: Number(res.headers['ratelimit-limit']),
        left: Number(res.headers['ratelimit-remaining']),
      }));
    });
    req.on('error', reject);
    req.end(JSON.stringify({ email: 'nobody@example.com', password: 'WrongPassword1!' }));
  });
  return { signIn, limiterErrors, cleanUp };
};

// What Vercel's proxy sends to the app: it drops the visitor's X-Forwarded-For and writes its own.
const throughVercel = (visitor) => ({
  'X-Forwarded-For': visitor,
  'X-Real-IP': visitor,
  Forwarded: `for=${visitor};host=example.vercel.app;proto=https`,
});

const testVercel = async () => {
  console.log('\n[1] On Vercel');
  const { signIn, limiterErrors, cleanUp } = await start(true);
  const anna = '198.51.100.10';
  const bilal = '198.51.100.20';

  const first = await signIn(throughVercel(anna));
  check(first.status === 401 && first.left === first.limit - 1, `a wrong password is refused and counted (${first.status}, ${first.left} of ${first.limit} left)`);

  const other = await signIn(throughVercel(bilal));
  check(other.left === other.limit - 1, `a second visitor has a count of their own (${other.left} left)`);

  // Even if the proxy kept what the visitor sent and only added to it, the last address decides.
  const forged = await signIn({ ...throughVercel(anna), 'X-Forwarded-For': `203.0.113.1, ${anna}` });
  check(forged.left === first.left - 1, `a made-up X-Forwarded-For does not reset the count (${forged.left} left)`);

  let last = forged;
  for (let i = 0; i < first.limit && last.status !== 429; i += 1) {
    last = await signIn({ ...throughVercel(anna), 'X-Forwarded-For': `203.0.113.${i + 2}, ${anna}` });
  }
  check(last.status === 429, `a new made-up address each time still ends in 429 (${last.status})`);

  const blocked = await signIn({
    ...throughVercel(anna),
    'X-Real-IP': '203.0.113.99',
    'X-Vercel-Forwarded-For': '203.0.113.99',
    Forwarded: 'for=203.0.113.99',
  });
  check(blocked.status === 429, `other made-up address headers do not help either (${blocked.status})`);

  const after = await signIn(throughVercel(bilal));
  check(after.status === 401, `the second visitor can still try (${after.status})`);
  check(limiterErrors.length === 0, `the limiter logs no validation error (${limiterErrors.join(', ') || 'none'})`);
  await cleanUp();
};

const testLocal = async () => {
  console.log('\n[2] On a developer\'s machine');
  const { signIn, limiterErrors, cleanUp } = await start(false);
  const first = await signIn();
  check(first.status === 401 && first.left === first.limit - 1, `sign-in works without a proxy (${first.status}, ${first.left} of ${first.limit} left)`);
  check(limiterErrors.length === 0, `the limiter logs no validation error (${limiterErrors.join(', ') || 'none'})`);
  const forged = await signIn({ 'X-Forwarded-For': '203.0.113.1' });
  check(forged.left === first.left - 1, `a made-up X-Forwarded-For is ignored (${forged.left} left)`);
  await cleanUp();
};

const parts = { vercel: testVercel, local: testLocal };
const part = parts[process.argv[2]];
if (part) {
  await part();
  process.exit(failures ? 1 : 0);
}

// Each part needs a fresh app, so each runs in a process of its own.
let failedParts = 0;
for (const name of Object.keys(parts)) {
  const code = await new Promise((resolve) => {
    fork(fileURLToPath(import.meta.url), [name]).on('exit', resolve);
  });
  if (code !== 0) failedParts += 1;
}
console.log(failedParts ? '\n✗ RATE LIMIT TEST FAILED' : '\nALL RATE LIMIT CHECKS PASSED');
process.exit(failedParts ? 1 : 0);
