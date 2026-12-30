// Changing the password, deleting the account and the currency rates.
// Standalone script (like the other server/test*.js files): node server/testAccount.js
import mongoose from 'mongoose';
import { readdirSync } from 'fs';
import { useIsolatedTestDatabase } from './testHelpers/testDatabase.js';

process.env.JWT_SECRET = 'account-test-secret-that-is-long-enough-1234567890';
process.env.NODE_ENV = 'test';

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
const call = async (handler, req) => {
  const res = { statusCode: 200, status(c) { this.statusCode = c; return this; }, json(d) { this.data = d; return this; } };
  await handler(req, res);
  return res;
};

async function run() {
  const cleanUp = await useIsolatedTestDatabase();
  await mongoose.connect(process.env.MONGODB_URI);
  const auth = await import('./controllers/authController.js');
  const { protect } = await import('./middleware/auth.js');
  const { User } = await import('./models/User.js');
  // The running server has every model loaded, so deleting an account reaches them all.
  for (const file of readdirSync(new URL('./models/', import.meta.url))) await import(`./models/${file}`);
  const { convertCurrency, currentRates, useLiveRates } = await import('./utils/currency.js');

  const works = async (token) => {
    let ok = false;
    const req = { headers: { authorization: `Bearer ${token}` } };
    await protect(req, { status() { return this; }, json() { return this; } }, () => { ok = true; });
    return ok;
  };
  const register = async (email) => (await call(auth.registerUser, { body: { name: 'Test', email, password: 'first-pass-1' } })).data;
  const me = await register('one@example.com');
  const other = await register('two@example.com');
  const user = { _id: me._id };
  let token = me.token;

  await check('1. the current password is needed, and the new one has 8 characters or more', async () => {
    const wrong = await call(auth.changePassword, { body: { currentPassword: 'nope', newPassword: 'second-pass-2' }, user });
    const none = await call(auth.changePassword, { body: { newPassword: 'second-pass-2' }, user });
    const short = await call(auth.changePassword, { body: { currentPassword: 'first-pass-1', newPassword: 'short' }, user });
    const object = await call(auth.changePassword, { body: { currentPassword: { $ne: '' }, newPassword: 'second-pass-2' }, user });
    expect([wrong, none, short, object].every((r) => r.statusCode === 400), 'a wrong request was accepted');
    expect(await works(token), 'the session was ended by a refused change');
  });

  await check('2. a changed password signs in, and ends the other sessions only', async () => {
    const res = await call(auth.changePassword, { body: { currentPassword: 'first-pass-1', newPassword: 'second-pass-2' }, user });
    expect(res.statusCode === 200 && res.data.token, 'the change was refused');
    expect(!(await works(token)), 'the old session still works');
    token = res.data.token;
    expect(await works(token), 'this session was ended');
    expect((await call(auth.loginUser, { body: { email: me.email, password: 'first-pass-1' } })).statusCode === 401, 'the old password still works');
    expect((await call(auth.loginUser, { body: { email: me.email, password: 'second-pass-2' } })).statusCode === 200, 'the new password does not work');
  });

  await check('3. a forgotten password can be replaced right after signing in with Google, not later', async () => {
    await User.updateOne({ _id: me._id }, { $set: { googleId: 'g-1' } });
    const late = await call(auth.changePassword, { body: { newPassword: 'third-pass-3' }, user, googleAt: Date.now() - 16 * 60 * 1000 });
    expect(late.statusCode === 400, 'an old Google sign-in was enough');
    const now = await call(auth.changePassword, { body: { newPassword: 'third-pass-3' }, user, googleAt: Date.now() });
    expect(now.statusCode === 200, 'a fresh Google sign-in was refused');
  });

  await check('4. the profile address no longer changes the password', async () => {
    await call(auth.updateUserProfile, { body: { password: 'sneaky-pass-4' }, user });
    expect((await call(auth.loginUser, { body: { email: me.email, password: 'sneaky-pass-4' } })).statusCode === 401, 'it did');
  });

  await check('5. deleting an account needs the password and removes everything in it, and nothing else', async () => {
    const owned = Object.values(mongoose.models).filter((m) => m.schema.path('userId'));
    expect(owned.length > 15, `only ${owned.length} models were loaded`);
    for (const model of owned) {
      await model.collection.dropIndexes().catch(() => {}); // so that rows this bare can be added
      await model.collection.insertMany([
        { userId: new mongoose.Types.ObjectId(String(me._id)), date: '2026-01-01', _t: 1 },
        { userId: new mongoose.Types.ObjectId(String(other._id)), date: '2026-01-01', _t: 1 },
      ]);
    }
    expect((await call(auth.deleteAccount, { body: { password: 'nope' }, user })).statusCode === 400, 'a wrong password was accepted');
    expect(await User.findById(me._id), 'the account went with a wrong password');
    expect((await call(auth.deleteAccount, { body: { password: 'third-pass-3' }, user })).statusCode === 200, 'deleting failed');
    expect(!(await User.findById(me._id)), 'the account is still there');
    for (const model of owned) {
      expect((await model.countDocuments({ userId: me._id })) === 0, `${model.modelName} was left behind`);
      expect((await model.countDocuments({ userId: other._id })) === 1, `${model.modelName} of someone else was removed`);
    }
    expect(await User.findById(other._id), 'someone else was deleted');
  });

  await check('6. an account without a password is deleted by typing its email', async () => {
    const google = await User.create({ name: 'G', email: 'g@example.com', googleId: 'g-2', authProvider: 'google' });
    const as = { user: { _id: google._id } };
    expect((await call(auth.deleteAccount, { ...as, body: { email: 'x@example.com' } })).statusCode === 400, 'another email was accepted');
    expect((await call(auth.deleteAccount, { ...as, body: { email: ' G@example.com ' } })).statusCode === 200, 'the right email was refused');
  });

  await check('7. rates of the day are used, and the fixed ones when they cannot be loaded', async () => {
    const real = globalThis.fetch;
    try {
      useLiveRates();
      globalThis.fetch = async () => { throw new Error('offline'); };
      const fixed = await currentRates();
      expect(fixed.date === null && fixed.rates.BDT === 120, 'no fixed rates while offline');
      const now = Date.now;
      Date.now = () => now() + 11 * 60 * 1000;
      globalThis.fetch = async () => ({
        ok: true,
        json: async () => ({ result: 'success', time_last_update_unix: 1798588800, base_code: 'USD', rates: { USD: 1, BDT: 125, SAR: 3.75 } }),
      });
      const live = await currentRates();
      Date.now = now;
      expect(live.rates.BDT === 125 && live.date, `got ${JSON.stringify(live)}`);
      expect(convertCurrency(125, 'BDT', 'USD') === 1, 'amounts are not converted with them');
    } finally {
      globalThis.fetch = real;
    }
  });

  await mongoose.disconnect();
  await cleanUp();
  console.log(`\n${passed} passed, ${failures.length} failed`);
  process.exit(failures.length ? 1 : 0);
}

run().catch((err) => { console.error(err); process.exit(1); });
