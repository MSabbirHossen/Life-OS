// Draws the pictures made for this app: scripts/workouts/drawings/*.svg and client/public/exercises/*.webp.
//
//   node scripts/workouts/draw/render.mjs              all of them
//   node scripts/workouts/draw/render.mjs walking yoga only these
//
// Needs Google Chrome (or CHROME=/path/to/it), ffmpeg and cwebp. Run it only after changing a pose.
import { execFileSync } from 'node:child_process';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';
import { picture } from './figure.mjs';
import { STRENGTH } from './strength.mjs';
import { CARDIO } from './cardio.mjs';
import { SPORTS } from './sports.mjs';
import { FLEXIBILITY } from './flexibility.mjs';

const CHROME = process.env.CHROME || '/Applications/Google Chrome.app/Contents/MacOS/Google Chrome';
const SIZE = 320;
const COLUMNS = 8;
const PER_SHEET = 64;
const here = path.dirname(fileURLToPath(import.meta.url));
const drawings = path.join(here, '../drawings');
const pictures = path.join(here, '../../../client/public/exercises');

const all = { ...STRENGTH, ...CARDIO, ...SPORTS, ...FLEXIBILITY };
const asked = process.argv.slice(2);
const unknown = asked.filter((id) => !all[id]);
if (unknown.length) throw new Error(`No drawing for: ${unknown.join(', ')}`);
const ids = asked.length ? asked : Object.keys(all);

const temp = fs.mkdtempSync(path.join(os.tmpdir(), 'lifeos-draw-'));
try {
  // Many drawings share one screenshot, because starting the browser is the slow part.
  for (let from = 0; from < ids.length; from += PER_SHEET) {
    const part = ids.slice(from, from + PER_SHEET);
    const svgs = part.map((id) => picture(all[id]));
    part.forEach((id, i) => fs.writeFileSync(path.join(drawings, `${id}.svg`), svgs[i]));
    const page = path.join(temp, 'sheet.html');
    const sheet = path.join(temp, 'sheet.png');
    fs.writeFileSync(page, `<!doctype html><style>body{margin:0;width:${SIZE * COLUMNS}px;display:flex;flex-wrap:wrap}svg{display:block}</style>${svgs.join('')}`);
    execFileSync(CHROME, [
      '--headless', '--disable-gpu', '--hide-scrollbars', `--user-data-dir=${path.join(temp, 'chrome')}`,
      `--window-size=${SIZE * COLUMNS},${SIZE * Math.ceil(PER_SHEET / COLUMNS)}`, `--screenshot=${sheet}`, pathToFileURL(page).href,
    ], { stdio: 'ignore', timeout: 60000 });
    part.forEach((id, i) => {
      const one = path.join(temp, 'one.png');
      const crop = `crop=${SIZE}:${SIZE}:${(i % COLUMNS) * SIZE}:${Math.floor(i / COLUMNS) * SIZE}`;
      execFileSync('ffmpeg', ['-y', '-loglevel', 'error', '-i', sheet, '-vf', crop, one]);
      execFileSync('cwebp', ['-quiet', '-preset', 'drawing', '-q', '80', one, '-o', path.join(pictures, `${id}.webp`)]);
    });
  }
} finally {
  fs.rmSync(temp, { recursive: true, force: true });
}
console.log(`${ids.length} drawings made`);
