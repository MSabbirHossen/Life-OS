// Regression test for F1: connecting to the database must never create a demo account.
// Standalone script (like the other server/test*.js files): node server/testNoDemoSeed.js
// Runs connectDB() against a throwaway in-memory MongoDB only.
import mongoose from 'mongoose';
import { MongoMemoryServer } from 'mongodb-memory-server';

const DEMO_EMAIL = 'demo@lifeos.app';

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

async function run() {
  console.log('--- NO DEMO SEED REGRESSION SUITE (F1) ---');
  const mongod = await MongoMemoryServer.create();
  const baseUri = mongod.getUri();

  // Production code path: the Vercel branch of connectDB().
  process.env.VERCEL = '1';
  process.env.NODE_ENV = 'production';
  process.env.MONGODB_URI = `${baseUri}prodlike`;
  const { connectDB } = await import('./config/db.js');
  const { User } = await import('./models/User.js');
  const { loginUser } = await import('./controllers/authController.js');
  const countDemo = () => mongoose.connection.collection('users').countDocuments({ email: DEMO_EMAIL });

  await check('1. production connection does not create a demo account', async () => {
    await connectDB();
    expect((await countDemo()) === 0, 'demo account was created');
  });

  await check('2. reconnecting does not create a demo account', async () => {
    for (let i = 0; i < 3; i += 1) {
      await mongoose.disconnect();
      await connectDB();
    }
    expect((await countDemo()) === 0, 'demo account was created on reconnect');
  });

  await check('3. renaming an existing demo account does not bring it back', async () => {
    const legacy = await User.create({ name: 'Demo User', email: DEMO_EMAIL, passwordHash: 'legacy-pass-123' });
    await User.updateOne({ _id: legacy._id }, { $set: { email: 'renamed@example.com' } });
    await mongoose.disconnect();
    await connectDB();
    expect((await countDemo()) === 0, 'demo account was re-created');
  });

  await check('4. the old public demo credentials do not sign in', async () => {
    const res = { statusCode: 200 };
    res.status = (c) => {
      res.statusCode = c;
      return res;
    };
    res.json = (d) => {
      res.body = d;
      return res;
    };
    await loginUser({ body: { email: DEMO_EMAIL, password: 'password123' } }, res);
    expect(res.statusCode === 401 && !res.body?.token, `login returned ${res.statusCode}`);
  });

  await check('5. concurrent cold starts do not create demo accounts', async () => {
    await mongoose.disconnect();
    process.env.MONGODB_URI = `${baseUri}concurrent`;
    await Promise.all(Array.from({ length: 5 }, () => connectDB()));
    expect((await countDemo()) === 0, 'demo account was created');
  });

  await check('6. local (non-Vercel) connection does not create a demo account', async () => {
    await mongoose.disconnect();
    delete process.env.VERCEL;
    process.env.NODE_ENV = 'development';
    process.env.MONGODB_URI = `${baseUri}localdev`;
    await connectDB();
    expect((await countDemo()) === 0, 'demo account was created');
  });

  await mongoose.disconnect();
  await mongod.stop();

  console.log(`\n${passed} passed, ${failures.length} failed`);
  if (failures.length) {
    console.log('FAILED:', failures.join('; '));
    process.exit(1);
  }
  console.log('ALL NO-DEMO-SEED TESTS PASSED');
}

run().catch(async (err) => {
  console.error('Suite crashed:', err);
  await mongoose.disconnect().catch(() => {});
  process.exit(1);
});
