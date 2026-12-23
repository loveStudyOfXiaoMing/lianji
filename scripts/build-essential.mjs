// Run after importing the pose library. Keeps common guides usable when a
// catalog chunk or a thumbnail is unreachable. Does not bundle full animations.
import fs from 'node:fs';
const read = file => JSON.parse(fs.readFileSync('src/data/' + file + '.json', 'utf8'));
const old = read('exerciseCatalog');
const added = read('openExercises');
const index = read('poseIndex');
const aliases = read('poseAliases');
const ids = JSON.parse(fs.readFileSync('scripts/sources/essentialIds.json', 'utf8'));
const previews = {};
const guides = {};
for (const id of ids) {
  const slug = index[aliases[id] ?? id];
  if (!slug || !(old[id] || added[id])) throw new Error(id);
  guides[id] = old[id] ?? added[id];
  previews[slug] = fs.readFileSync('public/poses/thumb/' + slug + '.webp').toString('base64');
}
for (const [name, data] of Object.entries({ essentialGuides: guides, previewFallback: previews })) {
  fs.writeFileSync('src/data/' + name + '.json', JSON.stringify(data) + '\n');
}
