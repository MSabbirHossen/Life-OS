// Regression tests for the S1 account-takeover fix and JWT secret hardening.
// Standalone script (like the other server/test*.js files): node server/testAuthSecurity.js
import mongoose from 'mongoose';
import jwt from 'jsonwebtoken';
import { MongoMemoryServer } from 'mongodb-memory-server';
import { User } from './models/User.js';
import * as authCtrl from './controllers/authController.js';
import { protect } from './middleware/auth.js';
import {
  TEST_GOOGLE_CLIENT_ID,
  installGoogleTestKeys,
  installAccessTokenStub,
  signGoogleIdToken,
  generateUntrustedKey,
} from './testHelpers/mockGoogle.js';

const TEST_JWT_SECRET = 'lifeos-test-only-jwt-secret-not-for-production';
process.env.JWT_SECRET = TEST_JWT_SECRET;
installGoogleTestKeys();

const mockRes = () => {
  const res = { statusCode: 200 };
  res.status = (code) => {
    res.statusCode = code;
    return res;
  };
  res.json = (data) => {
    res.jsonData = data;
    return res;
  };
  return res;
};

const callGoogle = async (body) => {
  const res = mockRes();
  await authCtrl.googleAuth({ body }, res);
  return res;
};

const callProtect = async (token) => {
  const res = mockRes();
  let nextCalled = false;
  await protect({ headers: { authorization: `Bearer ${token}` } }, res, () => {
    nextCalled = true;
  });
  return { res, nextCalled };
};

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
const expectRejected = (res, status) => {
  expect(res.statusCode === status, `expected ${status}, got ${res.statusCode}: ${JSON.stringify(res.jsonData)}`);
  expect(!res.jsonData?.token, 'a session token was issued');
};

const b64url = (obj) => Buffer.from(JSON.stringify(obj)).toString('base64url');
const now = () => Math.floor(Date.now() / 1000);

async function run() {
  console.log('--- AUTH SECURITY REGRESSION SUITE (S1) ---');
  const mongod = await MongoMemoryServer.create();
  await mongoose.connect(mongod.getUri());

  const victim = await User.create({
    name: 'Victim',
    email: 'victim@example.com',
    passwordHash: 'VictimPassword123!',
    authProvider: 'email',
  });

  // 1
  await check('1. testUser.email alone cannot authenticate', async () => {
    const res = await callGoogle({ testUser: { email: 'victim@example.com', googleId: 'attacker' } });
    expectRejected(res, 400);
    const after = await User.findById(victim._id);
    expect(!after.googleId, 'victim account was linked to a Google ID');
  });

  // 2
  await check('2. unsigned (alg=none) token is rejected', async () => {
    const forged = `${b64url({ alg: 'none', kid: 'lifeos-test-key' })}.${b64url({
      iss: 'https://accounts.google.com',
      aud: TEST_GOOGLE_CLIENT_ID,
      sub: 'attacker',
      email: 'victim@example.com',
      email_verified: true,
      iat: now(),
      exp: now() + 3600,
    })}.`;
    expectRejected(await callGoogle({ credential: forged }), 401);
  });

  // 2b (the former decode-only fallback accepted any three-part string with an email)
  await check('2b. token with a garbage signature is rejected', async () => {
    const valid = signGoogleIdToken({ sub: 'attacker', email: 'victim@example.com' });
    const [h, p] = valid.split('.');
    expectRejected(await callGoogle({ credential: `${h}.${p}.AAAA` }), 401);
  });

  // 3
  await check('3. token signed by an untrusted key is rejected', async () => {
    const token = signGoogleIdToken(
      { sub: 'attacker', email: 'victim@example.com' },
      { key: generateUntrustedKey() }
    );
    expectRejected(await callGoogle({ credential: token }), 401);
  });

  // 4
  await check('4. expired token is rejected', async () => {
    const token = signGoogleIdToken({
      sub: 'g-expired',
      email: 'expired@example.com',
      iat: now() - 7200,
      exp: now() - 3600,
    });
    expectRejected(await callGoogle({ credential: token }), 401);
  });

  // 5
  await check('5. token for another audience is rejected', async () => {
    const token = signGoogleIdToken({
      sub: 'g-aud',
      email: 'aud@example.com',
      aud: 'some-other-app.apps.googleusercontent.com',
    });
    expectRejected(await callGoogle({ credential: token }), 401);
  });

  // 6
  await check('6. token from another issuer is rejected', async () => {
    for (const iss of ['https://evil.example.com', 'googleapis.com']) {
      const token = signGoogleIdToken({ sub: 'g-iss', email: 'iss@example.com', iss });
      expectRejected(await callGoogle({ credential: token }), 401);
    }
  });

  // 7
  await check('7. unverified Google email cannot authenticate or link', async () => {
    const token = signGoogleIdToken({
      sub: 'g-unverified',
      email: 'victim@example.com',
      email_verified: false,
    });
    expectRejected(await callGoogle({ credential: token }), 403);
    const after = await User.findById(victim._id);
    expect(!after.googleId, 'victim account was linked by an unverified email');
    expect(!(await User.findOne({ googleId: 'g-unverified' })), 'an account was created');
  });

  // 8
  await check('8. valid verified ID token signs in (new account) and the session works', async () => {
    const token = signGoogleIdToken({ sub: 'g-valid-1', email: 'Valid.User@Example.com', name: 'Valid User' });
    const res = await callGoogle({ credential: token });
    expect(res.statusCode === 200 && res.jsonData?.token, `sign-in failed: ${JSON.stringify(res.jsonData)}`);
    expect(res.jsonData.email === 'valid.user@example.com', 'email was not normalised');
    const { nextCalled } = await callProtect(res.jsonData.token);
    expect(nextCalled, 'issued token was not accepted by protect');
  });

  await check('8b. verified identity links an existing email account; a different Google subject is refused', async () => {
    const first = await callGoogle({
      credential: signGoogleIdToken({ sub: 'g-victim', email: 'victim@example.com' }),
    });
    expect(first.statusCode === 200 && first.jsonData?.token, 'verified linking failed');
    expect(String(first.jsonData._id) === String(victim._id), 'linked to the wrong account');
    const other = await callGoogle({
      credential: signGoogleIdToken({ sub: 'g-someone-else', email: 'victim@example.com' }),
    });
    expectRejected(other, 409);
  });

  await check('8c. access token issued to another app is rejected', async () => {
    const restore = installAccessTokenStub({
      tokenInfo: { aud: 'other-app.apps.googleusercontent.com', sub: 'g-at', expiry_date: Date.now() + 60000 },
      profile: { sub: 'g-at', email: 'at@example.com', email_verified: true },
    });
    try {
      expectRejected(await callGoogle({ accessToken: 'ya29.foreign' }), 401);
    } finally {
      restore();
    }
  });

  await check('8d. access token whose profile subject differs is rejected', async () => {
    const restore = installAccessTokenStub({
      tokenInfo: { aud: TEST_GOOGLE_CLIENT_ID, sub: 'g-at', expiry_date: Date.now() + 60000 },
      profile: { sub: 'g-someone-else', email: 'victim@example.com', email_verified: true },
    });
    try {
      expectRejected(await callGoogle({ accessToken: 'ya29.mismatch' }), 401);
    } finally {
      restore();
    }
  });

  await check('8e. invalid access token is rejected', async () => {
    const restore = installAccessTokenStub({ tokenInfo: null, profile: null });
    try {
      expectRejected(await callGoogle({ accessToken: 'ya29.invalid' }), 401);
    } finally {
      restore();
    }
  });

  await check('8f. valid access token for this app signs in', async () => {
    const restore = installAccessTokenStub({
      tokenInfo: { aud: TEST_GOOGLE_CLIENT_ID, sub: 'g-at-ok', expiry_date: Date.now() + 60000 },
      profile: { sub: 'g-at-ok', email: 'at-ok@example.com', email_verified: true, name: 'AT User' },
    });
    try {
      const res = await callGoogle({ accessToken: 'ya29.valid' });
      expect(res.statusCode === 200 && res.jsonData?.token, `sign-in failed: ${JSON.stringify(res.jsonData)}`);
    } finally {
      restore();
    }
  });

  await check('8g. Google sign-in is refused when GOOGLE_CLIENT_ID is not configured', async () => {
    const saved = process.env.GOOGLE_CLIENT_ID;
    delete process.env.GOOGLE_CLIENT_ID;
    try {
      const token = signGoogleIdToken({ sub: 'g-noconf', email: 'noconf@example.com' });
      expectRejected(await callGoogle({ credential: token }), 503);
    } finally {
      process.env.GOOGLE_CLIENT_ID = saved;
    }
  });

  // The email on a password account is never verified, so its password must not outlive the
  // moment the real owner proves the email with Google.
  const register = async (email) => {
    const res = mockRes();
    await authCtrl.registerUser({ body: { name: 'Someone', email, password: 'Attacker123!' } }, res);
    return res.jsonData;
  };
  const login = async (email) => {
    const res = mockRes();
    await authCtrl.loginUser({ body: { email, password: 'Attacker123!' } }, res);
    return res;
  };

  await check('8h. an email registered in advance gives no access once its owner uses Google', async () => {
    const attacker = await register('owner-h@example.com');
    const owner = await callGoogle({ credential: signGoogleIdToken({ sub: 'g-owner-h', email: 'owner-h@example.com' }) });
    expect(owner.statusCode === 200 && owner.jsonData?.token, 'the owner could not sign in');
    expectRejected(await login('owner-h@example.com'), 400);
    const { res, nextCalled } = await callProtect(attacker.token);
    expect(!nextCalled && res.statusCode === 401, `the earlier session still works (${res.statusCode})`);
    expect((await callProtect(owner.jsonData.token)).nextCalled, "the owner's session was rejected");
  });

  await check('8i. a profile changed to another email gives no access once its owner uses Google', async () => {
    const attacker = await register('attacker-i@example.com');
    const update = mockRes();
    await authCtrl.updateUserProfile({ body: { email: 'owner-i@example.com' }, user: { _id: attacker._id } }, update);
    expect(update.jsonData?.token, 'profile update failed');
    const owner = await callGoogle({ credential: signGoogleIdToken({ sub: 'g-owner-i', email: 'owner-i@example.com' }) });
    expect(owner.statusCode === 200, 'the owner could not sign in');
    expectRejected(await login('owner-i@example.com'), 400);
    for (const token of [attacker.token, update.jsonData.token]) {
      expect(!(await callProtect(token)).nextCalled, 'an earlier session still works');
    }
  });

  await check('8j. later Google sign-ins keep other sessions and a password set afterwards', async () => {
    const signIn = () =>
      callGoogle({ credential: signGoogleIdToken({ sub: 'g-owner-j', email: 'owner-j@example.com' }) });
    await register('owner-j@example.com');
    const first = (await signIn()).jsonData;
    const changed = mockRes();
    await authCtrl.changePassword({ body: { newPassword: 'Attacker123!' }, user: { _id: first._id } }, changed);
    expect(changed.jsonData?.token, 'the first password was refused');
    expect((await signIn()).statusCode === 200, 'second sign-in failed');
    expect((await callProtect(changed.jsonData.token)).nextCalled, 'the session was ended');
    expect(!(await callProtect(first.token)).nextCalled, 'a session from before the new password still works');
    expect((await login('owner-j@example.com')).jsonData?.token, 'the new password was refused');
  });

  await check('8k. sessions from before this version stay valid', async () => {
    const user = await register('old-session@example.com');
    const old = jwt.sign({ id: user._id }, TEST_JWT_SECRET, { algorithm: 'HS256' });
    await User.collection.updateOne({ email: 'old-session@example.com' }, { $unset: { sessionVersion: '' } });
    expect((await callProtect(old)).nextCalled, 'an existing session was rejected');
  });

  // 9
  await check('9. missing or publicly known JWT_SECRET blocks token issuance and verification', async () => {
    const validToken = jwt.sign({ id: victim._id }, TEST_JWT_SECRET, { algorithm: 'HS256' });
    for (const value of [
      undefined,
      '',
      'super_secret_jwt_key_change_in_production_lifeos_2026',
      'your_jwt_secret_key_minimum_32_characters',
    ]) {
      if (value === undefined) delete process.env.JWT_SECRET;
      else process.env.JWT_SECRET = value;
      try {
        const loginRes = mockRes();
        await authCtrl.loginUser(
          { body: { email: 'victim@example.com', password: 'VictimPassword123!' } },
          loginRes
        );
        expect(!loginRes.jsonData?.token, `token issued with JWT_SECRET=${JSON.stringify(value)}`);
        const { res, nextCalled } = await callProtect(validToken);
        expect(!nextCalled && res.statusCode === 503, `protect did not fail closed (${res.statusCode})`);
      } finally {
        process.env.JWT_SECRET = TEST_JWT_SECRET;
      }
    }
  });

  await check('9b. tokens forged with the former default secret are rejected', async () => {
    const forged = jwt.sign({ id: victim._id }, 'super_secret_jwt_key_change_in_production_lifeos_2026');
    const { res, nextCalled } = await callProtect(forged);
    expect(!nextCalled && res.statusCode === 401, `forged token accepted (${res.statusCode})`);
  });

  // 10
  await check('10. email/password register and login still work', async () => {
    const regRes = mockRes();
    await authCtrl.registerUser(
      { body: { name: 'Regular', email: 'regular@example.com', password: 'Regular123!' } },
      regRes
    );
    expect(regRes.statusCode === 201 && regRes.jsonData?.token, 'registration failed');
    const loginRes = mockRes();
    await authCtrl.loginUser({ body: { email: 'regular@example.com', password: 'Regular123!' } }, loginRes);
    expect(loginRes.jsonData?.token, 'login failed');
    const badRes = mockRes();
    await authCtrl.loginUser({ body: { email: 'regular@example.com', password: 'wrong' } }, badRes);
    expectRejected(badRes, 401);
    const { nextCalled } = await callProtect(loginRes.jsonData.token);
    expect(nextCalled, 'login token was not accepted by protect');
  });

  await mongoose.disconnect();
  await mongod.stop();

  console.log(`\n${passed} passed, ${failures.length} failed`);
  if (failures.length) {
    console.log('FAILED:', failures.join('; '));
    process.exit(1);
  }
  console.log('ALL AUTH SECURITY REGRESSION TESTS PASSED');
}

run().catch(async (err) => {
  console.error('Suite crashed:', err);
  await mongoose.disconnect().catch(() => {});
  process.exit(1);
});
