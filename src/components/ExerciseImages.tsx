import { useEffect, useState } from 'react';
import { ChevronLeft, ChevronRight, Pause, Play } from 'lucide-react';
import { poses, hasIllustration, localPreview } from '../lib/poseMedia';
import illustrations from '../data/exerciseImages.json';
import { getExerciseGuide, type ExerciseGuide } from '../lib/exerciseGuides';

function isDiagram(id: string) {
  return illustrations[id as keyof typeof illustrations]?.startsWith('lianji-');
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
  const [backup, setBackup] = useState<{id: string; src: string}>();
  useEffect(() => {
    if (id || !name) return;
    let active = true;
    getExerciseGuide(name).then(guide => {
      if (active && guide) setResolved({name, id: guide.id});
    }).catch(() => {});
    return () => { active = false; };
  }, [id, name]);
  const key = id ?? (resolved?.name === name ? resolved?.id : undefined);
  if (!key || !hasIllustration(key) || failed === 'static-' + key) return <>{fallback}</>;
  if (poses[key] && failed !== key) return <img loading="lazy" decoding="async" width="48" height="48" alt=""
    src={backup?.id === key ? backup.src : `./poses/thumb/${poses[key]}.webp`}
    onError={async () => {
      const src = backup?.id === key ? undefined : await localPreview(poses[key]).catch(() => undefined);
      if (src) setBackup({id:key, src});
      else setFailed(key);
    }} />;
  if (!Object.hasOwn(illustrations, key)) return <>{fallback}</>;
  return <img loading="lazy" width="48" height="48" alt=""
    src={`./exercises/${key}-1.${isDiagram(key) ? 'svg' : 'webp'}`} onError={() => setFailed('static-' + key)} />;
}

export function PoseCredit() {
  return <><a href="https://github.com/laurentwu/open-exercises-dataset" target="_blank" rel="noreferrer">Laurent Wu · Open Exercises</a>
    {' · '}<a href="https://creativecommons.org/licenses/by/4.0/" target="_blank" rel="noreferrer">CC BY 4.0</a></>;
}

type ImageProps = { guide: ExerciseGuide; detail?: boolean };

export function ExerciseImages(props: ImageProps) {
  const slug = poses[props.guide.id];
  return slug ? <AnimatedPose key={slug} {...props} slug={slug} /> : <StaticPose key={props.guide.id} {...props} />;
}

function AnimatedPose({ guide, detail, slug }: ImageProps & { slug: string }) {
  const [playing, setPlaying] = useState(() => !matchMedia('(prefers-reduced-motion: reduce)').matches);
  const [failed, setFailed] = useState(false);
  const [loading, setLoading] = useState(true);
  const [preview, setPreview] = useState<string>();
  useEffect(() => {
    if (failed || !playing) localPreview(slug).then(setPreview).catch(() => {});
  }, [failed, playing, slug]);
  useEffect(() => {
    if (!loading || failed) return;
    const timer = window.setTimeout(() => setFailed(true), 8000);
    return () => window.clearTimeout(timer);
  }, [loading, failed, playing]);
  if (failed) return <>
    <p className="pose-unavailable" role="status">动画未加载 · <button type="button" onClick={() => { setLoading(true); setFailed(false); }}>重试</button></p>
    {preview && !Object.hasOwn(illustrations, guide.id)
      ? <figure className={detail ? 'pose-detail animated-pose' : 'pose-viewer animated-pose'}>
          <div className="pose-slider"><img src={preview} alt={guide.name + ' · 静态预览'} /></div>
          <figcaption>静态预览 · <PoseCredit /></figcaption>
        </figure>
      : <StaticPose guide={guide} detail={detail} />}
  </>;
  return <figure className={detail ? 'pose-detail animated-pose' : 'pose-viewer animated-pose'}>
    <div className="pose-slider">
      <img key={String(playing)} src={!playing && preview ? preview : `./poses/${playing ? '' : 'thumb/'}${slug}.webp`}
        fetchPriority="high" alt={guide.name + (playing ? ' · 动作演示' : ' · 动作预览')}
        onLoad={() => setLoading(false)} onError={() => setFailed(true)} />
      {loading && <span role="status" className="pose-loading">正在加载图解…</span>}
      <button type="button" aria-label={playing ? '停止演示' : '播放演示'} onClick={() => { setLoading(true); setPlaying(!playing); }}>
        {playing ? <Pause size={17} /> : <Play size={17} />}
      </button>
    </div>
    <figcaption><PoseCredit /></figcaption>
  </figure>;
}

function StaticPose({ guide, detail = false }: ImageProps) {
  const [frame, setFrame] = useState(1);
  const [failed, setFailed] = useState(false);
  const id = guide.id;
  const original = isDiagram(id);
  const available = Object.hasOwn(illustrations, id);
  if (!available || failed) {
    if (detail) return <p className="pose-unavailable">暂无示范图，可查看下方动作步骤</p>;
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
