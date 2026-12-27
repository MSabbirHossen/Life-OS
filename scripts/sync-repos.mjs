// Copies server/ and client/ from this repo's main branch to their own repos
// (lifeosserver, lifeosclient). Vercel deploys each of those from its main branch.
//
//   npm run sync:repos                       both repos
//   npm run sync:repos -- server             one repo
//   npm run sync:repos -- --dry-run          show what would change
//   npm run sync:repos -- --branch=<name>    push to a branch, to open a pull request
//   npm run sync:repos -- --replace          overwrite changes made directly in those repos
//
// Each sync adds one normal commit on top of the other repo's history. It never force-pushes.
import { execFileSync } from 'node:child_process';
import { mkdtempSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { dirname, join } from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';

const ROOT = join(dirname(fileURLToPath(import.meta.url)), '..');
const TARGETS = {
  server: 'https://github.com/MSabbirHossen/lifeosserver.git',
  client: 'https://github.com/MSabbirHossen/lifeosclient.git',
};

const args = process.argv.slice(2);
const dryRun = args.includes('--dry-run');
const replace = args.includes('--replace');
const branch = args.find((a) => a.startsWith('--branch='))?.slice('--branch='.length) || 'main';
const names = args.filter((a) => !a.startsWith('--'));
const unknown = [
  ...names.filter((n) => !TARGETS[n]),
  ...args.filter((a) => a.startsWith('--') && !/^--(dry-run|replace|branch=.+)$/.test(a)),
];
if (unknown.length) {
  console.error(`Unknown argument: ${unknown.join(', ')}`);
  process.exit(1);
}

const gitIn = (cwd) => (...a) =>
  execFileSync('git', a, { cwd, encoding: 'utf8', maxBuffer: 64 * 1024 * 1024 }).trim();
const git = gitIn(ROOT);

git('fetch', '--quiet', 'origin', 'main');
const source = git('rev-parse', 'origin/main');
const shortSource = source.slice(0, 7);
const subject = git('log', '-1', '--format=%s', source);
const history = git('rev-list', source).split('\n');

// Every version of a folder that this repo's main has ever had
const knownTrees = (folder) =>
  new Set(
    execFileSync('git', ['cat-file', '--batch-check=%(objectname)'], {
      cwd: ROOT,
      encoding: 'utf8',
      input: history.map((commit) => `${commit}:${folder}\n`).join(''),
      maxBuffer: 64 * 1024 * 1024,
    }).split('\n')
  );

const sync = (folder) => {
  const tree = git('rev-parse', `${source}:${folder}`);
  const temp = mkdtempSync(join(tmpdir(), `lifeos-${folder}-`));
  try {
    execFileSync('git', [
      'clone', '--quiet', '--bare', '--depth=1', '--filter=blob:none', '--branch=main', TARGETS[folder], temp,
    ]);
    const repo = gitIn(temp);
    const parent = repo('rev-parse', 'refs/heads/main');
    const current = repo('rev-parse', `${parent}^{tree}`);

    if (current === tree) {
      console.log(`${folder}: already up to date`);
      return;
    }
    if (!replace && !knownTrees(folder).has(current)) {
      throw new Error(
        `${TARGETS[folder]} has changes that were never in this repo. ` +
          'Bring them here first, or run again with --replace to overwrite them.'
      );
    }

    repo('fetch', '--quiet', '--depth=1', pathToFileURL(ROOT).href, 'refs/remotes/origin/main:refs/sync/source');
    if (dryRun) {
      const files = repo('diff-tree', '-r', '--name-only', '--no-renames', current, tree).split('\n');
      console.log(`${folder}: ${files.length} files would change (Life-OS ${shortSource})`);
      return;
    }
    const commit = repo(
      '-c', `user.name=${git('config', 'user.name')}`,
      '-c', `user.email=${git('config', 'user.email')}`,
      'commit-tree', tree, '-p', parent,
      '-m', `chore(sync): update from Life-OS ${shortSource}`,
      '-m', `${subject}\n\nSource: https://github.com/MSabbirHossen/Life-OS/commit/${source}`
    );
    repo('push', '--quiet', 'origin', `${commit}:refs/heads/${branch}`);
    console.log(`${folder}: pushed ${commit.slice(0, 7)} to ${branch} (Life-OS ${shortSource})`);
  } finally {
    rmSync(temp, { recursive: true, force: true });
  }
};

let failed = false;
for (const folder of names.length ? names : Object.keys(TARGETS)) {
  try {
    sync(folder);
  } catch (err) {
    failed = true;
    console.error(`${folder}: ${err.stderr?.toString().trim() || err.message}`);
  }
}
if (failed) process.exit(1);
