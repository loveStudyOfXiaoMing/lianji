// Regenerates src/data/exerciseCatalog.json from the text-only part of
// hasaneyldrm/exercises-dataset (MIT). The dataset's GIFs and images are NOT
// used: they belong to Gym visual and are not covered by the MIT licence.
//
// Usage: node scripts/build-exercise-guides.mjs [path/to/exercises.json]
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const SOURCE_COMMIT = '7455efae41b330c265e7cd4b78dfa848e7ce5ebd';
const SOURCE_URL = `https://raw.githubusercontent.com/hasaneyldrm/exercises-dataset/${SOURCE_COMMIT}/data/exercises.json`;
const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const localInput = process.argv[2];
const rawText = localInput
  ? fs.readFileSync(localInput, 'utf8')
  : await (await fetch(SOURCE_URL)).text();
const source = JSON.parse(rawText.replace(/^\uFEFF/, ''));
if (!Array.isArray(source) || source.length < 1000) {
  throw new Error(`Unexpected exercises.json shape (${source?.length ?? 'no array'})`);
}

const nameIndex = JSON.parse(fs.readFileSync(path.join(root, 'scripts', 'sources', 'exerciseNames.json'), 'utf8'));
const AREA_BY_BODY = {
  chest: 'chest', back: 'back', shoulders: 'shoulders',
  'upper arms': 'arms', 'lower arms': 'arms',
  'upper legs': 'legs', 'lower legs': 'legs',
  waist: 'core', cardio: 'cardio',
};
const catalog = {};
let withChinese = 0;
for (const entry of source) {
  const steps = (entry.instruction_steps?.zh ?? [])
    .map((step) => String(step).trim())
    .filter(Boolean);
  if (!steps.length) continue;
  withChinese += 1;
  const meta = nameIndex[entry.id];
  const bodyPart = String(meta?.[1] ?? entry.body_part ?? '').toLowerCase();
  const target = String(entry.target ?? '').toLowerCase();
  const area = bodyPart === 'upper legs' || bodyPart === 'lower legs'
    ? (target === 'glutes' ? 'glutes' : 'legs')
    : (AREA_BY_BODY[bodyPart] ?? 'other');
  catalog[entry.id] = {
    name: meta?.[0] ?? entry.name,
    english: entry.name,
    area,
    equipment: meta?.[2] ?? entry.equipment ?? '',
    target,
    secondary: entry.secondary_muscles ?? [],
    steps,
  };
}
const sorted = Object.fromEntries(Object.entries(catalog).sort(([a], [b]) => a.localeCompare(b)));
const output = path.join(root, 'src', 'data', 'exerciseCatalog.json');
fs.writeFileSync(output, JSON.stringify(sorted));
console.log(`Wrote ${Object.keys(sorted).length}/${source.length} guides (${withChinese} with Chinese steps) to ${output}; ${fs.statSync(output).size} bytes`);
