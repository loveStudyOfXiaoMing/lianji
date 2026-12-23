import { useState } from 'react';
import { ChevronLeft, ChevronRight } from 'lucide-react';
import illustrations from '../data/exerciseImages.json';
import type { ExerciseGuide } from '../lib/exerciseGuides';

const variants: Record<string, string> = {
  '0383': '额头支撑变式',
  '0027': '宽肘划船变式',
  '0150': '宽握变式',
  '0274': '小腿垫高变式',
  '1372': '杠铃负重变式',
};

export function ExerciseThumbnail({ id, fallback }: { id?: string; fallback: string }) {
  const [failed, setFailed] = useState(false);
  if (!id || !Object.hasOwn(illustrations, id) || failed) return <>{fallback}</>;
  return <img loading="lazy" width="48" height="48" alt=""
    src={`./exercises/${id}-1.${id === '0233' ? 'svg' : 'webp'}`} onError={() => setFailed(true)} />;
}

export function ExerciseImages({ guide, detail = false }: { guide: ExerciseGuide; detail?: boolean }) {
  const [frame, setFrame] = useState(1);
  const [failed, setFailed] = useState(false);
  const id = guide.id;
  const original = id === '0233';
  const available = Object.hasOwn(illustrations, id);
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
        ) : original ? '练迹 · 绳索面拉示意图' : (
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
