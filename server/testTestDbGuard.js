// Verifies the F3 test-database guard (testHelpers/testDatabase.js).
// Standalone script: node server/testTestDbGuard.js
// It never connects to a remote database: unsafe targets must be refused before any connection.
import http from 'http';
import { spawn } from 'child_process';
import { fileURLToPath } from 'url';
import path from 'path';
import { isLocalMongoUri } from './testHelpers/testDatabase.js';

const here = path.dirname(fileURLToPath(import.meta.url));

let passed = 0;
const failures = [];
const check = async (name, fn) => {
  try {
    await fn();
    passed += 1;
    console.log(`✓ ${name}`);
  } catch (err) {
    failures.push(name);
    console.log(`✗ ${name}\n    ${err.message}`);
  }
};
const expect = (condition, message) => {
  if (!condition) throw new Error(message);
};

// Runs a child script with an environment that sources nothing from server/.env for the tested keys.
const runScript = (code, env) =>
  new Promise((resolve) => {
    const child = spawn(process.execPath, ['--input-type=module', '-e', code], {
      cwd: here,
      env: { PATH: process.env.PATH, HOME: process.env.HOME, ...env },
    });
    let output = '';
    child.stdout.on('data', (d) => (output += d));
    child.stderr.on('data', (d) => (output += d));
    child.on('exit', (status) => resolve({ status, output }));
  });

const isolateCode = `
  import { useIsolatedTestDatabase } from './testHelpers/testDatabase.js';
  const stop = await useIsolatedTestDatabase();
  console.log('TARGET=' + process.env.MONGODB_URI);
  await stop();
`;

async function run() {
  console.log('--- TEST DATABASE GUARD SUITE (F3) ---');

  await check('1. only local mongodb:// URIs count as isolated', async () => {
    const local = [
      'mongodb://127.0.0.1:27017/lifeos-test',
      'mongodb://localhost/lifeos',
      'mongodb://user:pw@localhost:27017,127.0.0.1:27018/db?replicaSet=rs',
      'mongodb://[::1]:27017/db',
    ];
    const remote = [
      'mongodb+srv://user:pw@cluster0.example.mongodb.net/lifeOsDB',
      'mongodb://user:pw@db.example.com:27017/lifeOsDB',
      'mongodb://localhost:27017,db.example.com:27017/db',
      'mongodb://localhost.example.com/db',
      'mongodb://user:p@ss@evil.example.com/db',
      '',
      undefined,
    ];
    for (const uri of local) expect(isLocalMongoUri(uri), `${uri} should be local`);
    for (const uri of remote) expect(!isLocalMongoUri(uri), `${uri} should not be local`);
  });

  await check('2. a remote MONGODB_URI (e.g. from server/.env) is ignored in favour of a throwaway database', async () => {
    const { status, output } = await runScript(isolateCode, {
      MONGODB_URI: 'mongodb+srv://user:pw@cluster0.example.mongodb.net/lifeOsDB',
    });
    expect(status === 0, `exit ${status}: ${output}`);
    const target = (output.match(/TARGET=(\S+)/) || [])[1];
    expect(target && isLocalMongoUri(target), `target was ${target}`);
  });

  await check('3. a remote TEST_MONGODB_URI is refused', async () => {
    const { status, output } = await runScript(isolateCode, {
      TEST_MONGODB_URI: 'mongodb+srv://user:pw@cluster0.example.mongodb.net/test',
    });
    expect(status === 1 && /Refusing to run/.test(output), `exit ${status}: ${output}`);
    expect(!/TARGET=/.test(output), 'continued after refusal');
  });

  await check('4. a local TEST_MONGODB_URI is used as given', async () => {
    const { status, output } = await runScript(isolateCode, {
      TEST_MONGODB_URI: 'mongodb://127.0.0.1:1/explicit-test',
    });
    expect(status === 0 && output.includes('TARGET=mongodb://127.0.0.1:1/explicit-test'), output);
  });

  await check('5. production-like environments are refused', async () => {
    for (const env of [{ VERCEL: '1' }, { NODE_ENV: 'production' }]) {
      const { status, output } = await runScript(isolateCode, env);
      expect(status === 1 && /Refusing to run/.test(output), `${JSON.stringify(env)} -> exit ${status}`);
    }
  });

  // A fake API whose /api/health reports the given database host.
  const withFakeServer = async (dbHost, fn) => {
    const server = http.createServer((req, res) => {
      res.setHeader('Content-Type', 'application/json');
      res.end(JSON.stringify({ status: 'ok', dbHost }));
    });
    await new Promise((r) => server.listen(0, '127.0.0.1', r));
    try {
      await fn(`http://127.0.0.1:${server.address().port}/api`);
    } finally {
      server.close();
    }
  };
  const serverCheckCode = (base) => `
    import { assertLocalTestServer } from './testHelpers/testDatabase.js';
    await assertLocalTestServer(${JSON.stringify(base)});
    console.log('ALLOWED');
  `;

  await check('6. HTTP scripts refuse a local server connected to a remote database', async () => {
    await withFakeServer('ac-xyz-shard-00-01.example.mongodb.net', async (base) => {
      const { status, output } = await runScript(serverCheckCode(base), {});
      expect(status === 1 && !output.includes('ALLOWED'), `exit ${status}: ${output}`);
    });
  });

  await check('7. HTTP scripts refuse a non-local API and an unverifiable server', async () => {
    let r = await runScript(serverCheckCode('https://lifeosserver.vercel.app/api'), {});
    expect(r.status === 1 && !r.output.includes('ALLOWED'), `remote API allowed: ${r.output}`);
    r = await runScript(serverCheckCode('http://127.0.0.1:9/api'), {});
    expect(r.status === 1 && !r.output.includes('ALLOWED'), `unreachable server allowed: ${r.output}`);
  });

  await check('8. HTTP scripts accept a local server on a local database', async () => {
    await withFakeServer('127.0.0.1', async (base) => {
      const { status, output } = await runScript(serverCheckCode(base), {});
      expect(status === 0 && output.includes('ALLOWED'), `exit ${status}: ${output}`);
    });
  });

  console.log(`\n${passed} passed, ${failures.length} failed`);
  if (failures.length) {
    console.log('FAILED:', failures.join('; '));
    process.exit(1);
  }
  console.log('ALL TEST DATABASE GUARD TESTS PASSED');
}

run().catch((err) => {
  console.error('Suite crashed:', err);
  process.exit(1);
});
