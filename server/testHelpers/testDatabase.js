// Test-only guards: database-dependent scripts must never reach a shared or production database.
// They fail closed whenever the target cannot be verified as local and disposable.
import { MongoMemoryServer } from 'mongodb-memory-server';

const LOCAL_HOSTS = new Set(['localhost', '127.0.0.1', '::1', '[::1]']);

const fail = (message) => {
  console.error(`[test-db-guard] Refusing to run: ${message}`);
  process.exit(1);
};

// True only for mongodb:// URIs whose every host is the local machine (never mongodb+srv://).
export const isLocalMongoUri = (uri) => {
  if (typeof uri !== 'string' || !uri.startsWith('mongodb://')) return false;
  const authority = uri.slice('mongodb://'.length).split('/')[0].split('?')[0];
  const hostList = authority.includes('@') ? authority.slice(authority.lastIndexOf('@') + 1) : authority;
  const hosts = hostList.split(',').map((h) => h.replace(/:\d+$/, '').toLowerCase());
  return hosts.length > 0 && hosts.every((h) => LOCAL_HOSTS.has(h));
};

export const assertNotProductionEnvironment = () => {
  if (process.env.VERCEL) fail('VERCEL is set');
  if (process.env.NODE_ENV === 'production') fail('NODE_ENV is production');
};

// Points MONGODB_URI (read by connectDB) at a disposable database and returns a cleanup function.
// Uses TEST_MONGODB_URI when it is a local mongodb:// URI, otherwise a fresh in-memory server.
// Any MONGODB_URI loaded from server/.env is deliberately ignored.
export const useIsolatedTestDatabase = async () => {
  assertNotProductionEnvironment();
  const explicit = process.env.TEST_MONGODB_URI;
  if (explicit) {
    if (!isLocalMongoUri(explicit)) fail('TEST_MONGODB_URI must be a mongodb:// URI on localhost');
    process.env.MONGODB_URI = explicit;
    return async () => {};
  }
  const mongod = await MongoMemoryServer.create();
  process.env.MONGODB_URI = `${mongod.getUri()}lifeos-test`;
  return async () => {
    await mongod.stop();
  };
};

// For scripts that exercise an already running server over HTTP: the server must be local and
// report (through /api/health) that it is connected to a local database.
export const assertLocalTestServer = async (apiBase) => {
  assertNotProductionEnvironment();
  let url;
  try {
    url = new URL(apiBase);
  } catch {
    fail(`invalid API base URL ${apiBase}`);
  }
  if (!LOCAL_HOSTS.has(url.hostname.toLowerCase())) fail(`API ${url.origin} is not on localhost`);
  let health;
  try {
    const res = await fetch(`${url.origin}/api/health`);
    health = await res.json();
  } catch {
    fail(`could not read ${url.origin}/api/health to verify the server's database`);
  }
  const dbHost = String(health?.dbHost || '').toLowerCase();
  if (!LOCAL_HOSTS.has(dbHost)) fail(`server at ${url.origin} is not connected to a local database`);
};
