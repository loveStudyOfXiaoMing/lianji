import fs from 'node:fs';
import path from 'node:path';
// Open Exercises Dataset v0.2.0, pin and attribution in NOTICE.md.
// node scripts/import-poses.mjs <path to upstream checkout>
const read = file => JSON.parse(fs.readFileSync(file, 'utf8'));
const save = (file, value) => fs.writeFileSync(file, JSON.stringify(value) + '\n');
const source = process.argv[2];
const matches = read('scripts/sources/openMatches.json');
const catalog = read('src/data/exerciseCatalog.json');
const muscles = read(path.join(source,'taxonomy.json')).muscles;
const labels = read(path.join(source, 'locales/zh-Hans/taxonomy.json'));
const poses = {}, additions = {};
const names = new Set(Object.values(catalog).map(x => x.name));
const rename = {
  'bulgarian-split-squat': '徒手保加利亚分腿蹲',
  'kettlebell-double-clean-and-jerk': '双壶铃翻铃接上挺',
};
fs.mkdirSync('public/poses', { recursive: true });
for (const file of fs.readdirSync(path.join(source, 'exercises')).sort()) {
  if (!file.endsWith('.json')) continue;
  const readSource = dir => read(path.join(source, dir, file));
  const x = readSource('exercises');
  const cn = readSource('locales/zh-Hans/exercises');
  const en = readSource('locales/en/exercises');
  const key = matches[x.id] || 'oe-' + x.id;
  if (poses[key] || (matches[x.id] && !catalog[key])) throw Error(key);
  const media = path.join(source, 'media', x.id + '.webp');
  if (!fs.readFileSync(media).includes('ANMF')) throw Error(media);
  fs.copyFileSync(media, 'public/poses/' + x.id + '.webp');
  poses[key] = x.id;
  const keywords = [cn.name, ...cn.aliases, en.name, ...en.aliases].join(' ');
  if (catalog[key]) {
    additions[key] = { keywords };
    continue;
  }
  const name = rename[x.id] ?? cn.name;
  if (names.has(name)) throw Error(name);
  names.add(name);
  const muscle = id => labels.muscles[id];
  const primary = x.muscles.primary[0];
  const region = muscles[primary].region;
  const area = x.category === 'cardio' ? 'cardio' : primary === 'glutes' ? 'glutes' : region === 'neck' ? 'other' : region;
  additions[key] = {
    name, english: en.name, keywords, area,
    equipment: x.equipment.map(id => labels.equipment[id]).join('、') || '自重',
    target: x.muscles.primary.map(muscle).join('、'),
    secondary: x.muscles.secondary.map(muscle), steps: cn.steps
  };
}
save('src/data/poseIndex.json', poses);
save('src/data/openExercises.json', additions);
console.log(Object.keys(poses).length, Object.values(additions).filter(x=>x.name && !x.area).length);
