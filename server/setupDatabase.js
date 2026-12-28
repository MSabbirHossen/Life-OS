// Creates the collections and indexes of every model in the database of MONGODB_URI.
// On Vercel the server does not do this itself (see config/db.js), so run it before
// publishing a new model or index. It never drops an index or touches a document.
//   npm run db:check    only says what is missing (exit code 1 if anything is)
//   npm run db:setup
import { readdir } from 'node:fs/promises';
import path from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';
import dotenv from 'dotenv';
import mongoose from 'mongoose';

const here = path.dirname(fileURLToPath(import.meta.url));

const loadModels = async () => {
  const folder = path.join(here, 'models');
  for (const file of (await readdir(folder)).filter((f) => f.endsWith('.js'))) {
    await import(pathToFileURL(path.join(folder, file)));
  }
  return Object.values(mongoose.models);
};

// What a model asks for and the database does not have: [{ collection, index }], without
// `index` when the whole collection is missing.
export const findMissing = async () => {
  const models = await loadModels();
  const there = new Set((await mongoose.connection.db.listCollections({}, { nameOnly: true }).toArray()).map((c) => c.name));
  const missing = [];
  for (const model of models) {
    const { name } = model.collection;
    if (!there.has(name)) missing.push({ collection: name });
    else for (const index of (await model.diffIndexes()).toCreate) missing.push({ collection: name, index });
  }
  return missing;
};

export const setUp = async () => {
  for (const model of await loadModels()) {
    await model.createCollection();
    await model.createIndexes();
  }
};

if (process.argv[1] && path.resolve(process.argv[1]) === fileURLToPath(import.meta.url)) {
  dotenv.config({ path: path.join(here, '.env'), quiet: true });
  if (!process.env.MONGODB_URI) {
    console.error('Set MONGODB_URI, for example in server/.env.');
    process.exit(1);
  }
  let missing = [];
  try {
    await mongoose.connect(process.env.MONGODB_URI, { autoIndex: false, autoCreate: false, serverSelectionTimeoutMS: 10000 });
    console.log(`Database "${mongoose.connection.name}" on ${mongoose.connection.host}`);
    if (!process.argv.includes('--check')) await setUp();
    missing = await findMissing();
    for (const { collection, index } of missing) console.log(`✗ missing: ${collection}${index ? ` ${JSON.stringify(index)}` : ''}`);
    if (!missing.length) console.log(`✓ all ${Object.keys(mongoose.models).length} collections and their indexes are there`);
  } catch (error) {
    console.error(`✗ ${error.message}`);
    missing = [error];
  } finally {
    await mongoose.disconnect();
  }
  process.exit(missing.length ? 1 : 0);
}
