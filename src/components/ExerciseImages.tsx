import { useEffect, useState } from 'react';
import { ChevronLeft, ChevronRight } from 'lucide-react';
import illustrations from '../data/exerciseImages.json';
import { getExerciseGuide, type ExerciseGuide } from '../lib/exerciseGuides';

export function hasIllustration(id: string) {
  return Object.hasOwn(illustrations, id);
}

function isDiagram(id: string) {
  return hasIllustration(id) && illustrations[id as keyof typeof illustrations].startsWith('lianji-');
}

const variants: Record<string, string> = {
  '0383': '额头支撑变式',
  '0027': '宽肘划船变式',
  '0150': '宽握变式',
  '0274': '小腿垫高变式',
  '1372': '杠铃负重变式',
  '0602': '俯视图',
};

export function ExerciseThumbnail({ id, name, fallback }: { id?: string; name?: string; fallback: string }) {
  const [resolved, setResolved] = useState<{name: string; id: string}>();
  const [failed, setFailed] = useState<string>();
  useEffect(() => {
    if (id || !name) return;
    let active = true;
    getExerciseGuide(name).then(guide => {
      if (active && guide) setResolved({name, id: guide.id});
    }).catch(() => {});
    return () => { active = false; };
  }, [id, name]);
  const key = id ?? (resolved?.name === name ? resolved?.id : undefined);
  if (!key || !hasIllustration(key) || failed === key) return <>{fallback}</>;
  return <img loading="lazy" width="48" height="48" alt=""
    src={`./exercises/${key}-1.${isDiagram(key) ? 'svg' : 'webp'}`} onError={() => setFailed(key)} />;
}

export function ExerciseImages({ guide, detail = false }: { guide: ExerciseGuide; detail?: boolean }) {
  const [frame, setFrame] = useState(1);
  const [failed, setFailed] = useState(false);
  const id = guide.id;
  const original = isDiagram(id);
  const available = hasIllustration(id);
  if (!available || failed) {
    if (detail) return null;
    return (
      <div className="pose-fallback">
        <strong>{guide.target} · {guide.equipment}</strong>
        <p>{guide.steps[0]}</p>
      </div>
    );
  }
  const image = (number: number) => (
    <img
      key={number}
      src={`./exercises/${id}-${number}.${original ? 'svg' : 'webp'}`}
      alt={`${guide.name} · 示范图 ${number}`}
      onError={() => setFailed(true)}
    />
  );
  const flip = () => setFrame(current => 3 - current);
  return (
    <figure className={detail ? 'pose-detail' : 'pose-viewer'}>
      {detail ? (
        <div>{image(1)}{image(2)}</div>
      ) : (
        <div className="pose-slider">
          <button type="button" aria-label="上一张示范图" onClick={flip}><ChevronLeft /></button>
          {image(frame)}
          <button type="button" aria-label="下一张示范图" onClick={flip}><ChevronRight /></button>
        </div>
      )}
      <figcaption>
        {variants[id] && <span>{variants[id]} · </span>}
        {!detail ? (
          <span aria-live="polite">示范图 {frame} / 2</span>
        ) : original ? '练迹 · 动作示意图' : (
          <>
            <a href="https://github.com/everkinetic/data" target="_blank" rel="noreferrer">Everkinetic · Greg Priday</a>
            {' · '}<a href="https://creativecommons.org/licenses/by-sa/4.0/" target="_blank" rel="noreferrer">CC BY-SA 4.0</a>
            {' · 缩放转码'}
          </>
        )}
      </figcaption>
    </figure>
  );
}
