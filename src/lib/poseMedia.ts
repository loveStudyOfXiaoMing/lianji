import index from '../data/poseIndex.json';
import aliases from '../data/poseAliases.json';
import illustrations from '../data/exerciseImages.json';

// Share only the illustration. Both IDs keep their own steps, names and logs.
export const poses: Record<string, string> = { ...index };
for (const [id, target] of Object.entries(aliases)) poses[id] = poses[target];

export function hasIllustration(id: string) {
  return Object.hasOwn(illustrations, id) || Boolean(poses[id]);
}

export async function localPreview(slug: string) {
  const { default: data } = await import('../data/previewFallback.json');
  const image = (data as Record<string, string>)[slug];
  return image ? 'data:image/webp;base64,' + image : undefined;
}
