// The server no longer creates its own indexes on Vercel, so `npm run db:setup` must
// create them all, and `npm run db:check` must notice when one is missing.
//   node server/testSetupDatabase.js
import mongoose from 'mongoose';
import { spawn } from 'node:child_process';
import { fileURLToPath } from 'node:url';
import { MongoMemoryServer } from 'mongodb-memory-server';

const mongod = await MongoMemoryServer.create();
const uri = `${mongod.getUri()}setup`;
let failed = 0;
const check = (ok, text) => {
  console.log(`${ok ? '✓' : '✗'} ${text}`);
  if (!ok) failed += 1;
};
const command = (...args) => new Promise((resolve) => {
  const child = spawn(process.execPath, [fileURLToPath(new URL('./setupDatabase.js', import.meta.url)), ...args], {
    env: { ...process.env, MONGODB_URI: uri },
  });
  let stdout = '';
  child.stdout.on('data', (data) => { stdout += data; });
  child.on('close', (status) => resolve({ status, stdout }));
});

try {
  await mongoose.connect(uri, { autoIndex: false, autoCreate: false });
  const { db } = mongoose.connection;

  const empty = await command('--check');
  check(empty.status === 1 && /missing: users/.test(empty.stdout), 'an empty database is reported');
  check((await db.listCollections().toArray()).length === 0, 'and the check changes nothing');

  check((await command()).status === 0, 'the setup creates everything');
  check((await command('--check')).status === 0, 'and the check agrees');

  const logs = db.collection('salahlogs');
  const unique = (await logs.indexes()).find((i) => i.unique);
  check(Boolean(unique), 'the same prayer cannot be logged twice');
  await logs.insertOne({ note: 'stays' });
  await logs.dropIndex(unique.name);
  await logs.createIndex({ extra: 1 });
  const one = await command('--check');
  check(one.status === 1 && /missing: salahlogs \{/.test(one.stdout), 'one missing index is noticed');
  check((await command()).status === 0, 'and put back');
  check((await logs.countDocuments()) === 1 && (await logs.indexes()).some((i) => i.key.extra), 'without touching documents or other indexes');
} finally {
  await mongoose.disconnect();
  await mongod.stop();
}
process.exit(failed ? 1 : 0);
