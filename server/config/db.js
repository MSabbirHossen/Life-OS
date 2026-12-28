import mongoose from 'mongoose';
import dns from 'dns';

// Only set custom public DNS servers on local Windows machines (never inside Vercel serverless sandbox)
if (process.platform === 'win32' && !process.env.VERCEL) {
  try {
    dns.setServers(['8.8.8.8', '1.1.1.1']);
  } catch (e) {}
}

let cachedConn = null;
let connecting = null;
export let lastDbError = null;

const dropOldUsernameIndex = () =>
  mongoose.connection.collection('users').dropIndex('username_1').catch(() => {});

/**
 * Check if the Atlas host is reachable via DNS TXT lookup without hanging the driver.
 */
const checkAtlasReachable = async (uri) => {
  if (!uri || !uri.startsWith('mongodb+srv://')) return true;
  const match = uri.match(/@([^/?]+)/);
  if (!match) return true;
  const host = match[1];

  try {
    await Promise.race([
      dns.promises.resolveTxt(host),
      new Promise((_, reject) =>
        setTimeout(() => reject(new Error('DNS TXT preflight timeout (2000ms)')), 2000)
      ),
    ]);
    return true;
  } catch (err) {
    console.warn(`[MongoDB Atlas Preflight]: DNS TXT query failed (${err.message})`);
    return false;
  }
};

/**
 * Connect to MongoDB with connection caching and fallback.
 *
 * Opening the app sends several requests at once. They share one attempt: a second
 * mongoose.connect() returns before the first has finished, and with buffering off
 * its queries would fail.
 */
export const connectDB = () => {
  if (cachedConn && mongoose.connection.readyState === 1) return Promise.resolve(cachedConn);
  connecting ??= openConnection().finally(() => {
    connecting = null;
  });
  return connecting;
};

const openConnection = async () => {
  // Prevent Mongoose from queuing queries for 10s if disconnected
  mongoose.set('bufferCommands', false);

  const uri = process.env.MONGODB_URI;

  // In Vercel / serverless environment, connect directly to MongoDB Atlas
  if (process.env.VERCEL) {
    if (!uri) {
      const missingErr = new Error(
        'MONGODB_URI is not set in Vercel Environment Variables. Please add MONGODB_URI in your Vercel Project Settings.'
      );
      lastDbError = missingErr.message;
      throw missingErr;
    }

    try {
      console.log('[MongoDB Vercel] Connecting to MongoDB Atlas...');
      const conn = await mongoose.connect(uri, {
        serverSelectionTimeoutMS: 6000,
        connectTimeoutMS: 6000,
        socketTimeoutMS: 30000,
        maxPoolSize: 10,
        // Vercel pauses an idle server and its connections can die meanwhile. Requests
        // sent into a dead one wait for many seconds, so old ones are replaced, not reused.
        maxIdleTimeMS: 10000,
        // After a break up to ten copies of the server start at once. Each would send about
        // 100 commands to set up what is already there, and swamp the small database.
        // `npm run db:setup` does it instead, once, after a model has changed.
        autoIndex: false,
        autoCreate: false,
      });
      console.log(`[MongoDB Vercel Connected] Host: ${conn.connection.host} | DB: ${conn.connection.name}`);
      lastDbError = null;

      cachedConn = conn;
      return conn;
    } catch (err) {
      lastDbError = err.message;
      console.error('[MongoDB Vercel Error]:', err.message);
      throw err;
    }
  }

  const resolvedUri = uri || 'mongodb://127.0.0.1:27017/lifeos';
  const isReachable = await checkAtlasReachable(resolvedUri);

  if (isReachable) {
    try {
      console.log(`[MongoDB] Connecting to primary database...`);
      const conn = await mongoose.connect(uri, {
        serverSelectionTimeoutMS: 5000,
        connectTimeoutMS: 5000,
        socketTimeoutMS: 20000,
        family: 4,
        maxPoolSize: 10,
      });
      console.log(`[MongoDB Connected] Host: ${conn.connection.host} | DB: ${conn.connection.name}`);

      cachedConn = conn;
      await dropOldUsernameIndex();
      return conn;
    } catch (primaryError) {
      console.warn(`[MongoDB Primary Connection Failed]: ${primaryError.message}. Switching to fallback...`);
    }
  }

  // Fallback to in-memory database if not on Vercel
  if (!process.env.VERCEL) {
    try {
      console.log(`[MongoDB] Initializing in-memory database fallback...`);
      const { MongoMemoryServer } = await import('mongodb-memory-server');
      const mongod = await MongoMemoryServer.create();
      const memoryUri = mongod.getUri();
      const conn = await mongoose.connect(memoryUri);
      console.log(`[MongoDB Connected In-Memory Fallback] Host: ${conn.connection.host} | DB: ${conn.connection.name}`);
      cachedConn = conn;
      return conn;
    } catch (fallbackError) {
      console.error(`[MongoDB Fallback Error]: ${fallbackError.message}`);
    }
  } else {
    throw new Error('Please set MONGODB_URI in your Vercel Environment Variables to connect to MongoDB Atlas.');
  }
};

export default connectDB;
