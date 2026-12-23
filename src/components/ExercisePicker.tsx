import { memo, useEffect, useLayoutEffect, useMemo, useRef, useState, type FormEvent } from 'react';
import { ChevronRight, Plus, Search } from 'lucide-react';
import { ExerciseThumbnail, hasIllustration } from './ExerciseImages';
import { Sheet } from './Sheet';
import { areaStyle } from '../constants';
import type { LibraryExercise } from '../data/library';
import { loadExerciseCatalog, type ExerciseGuide } from '../lib/exerciseGuides';
import { pickerEntries, type PickerEntry } from '../lib/pickerEntries';
import type { Area, AreaOrMixed } from '../types';

interface ExercisePickerProps {
  open: boolean;
  onClose: () => void;
  onPick: (exercise: LibraryExercise | { name: string; area: Area }) => void;
  areaHint?: AreaOrMixed;
  title?: string;
  browse?: boolean;
}

const PAGE_SIZE = 50;

const ExerciseRow = memo(function ExerciseRow({ entry, browse, choose }: {
  entry: PickerEntry;
  browse: boolean;
  choose: (exercise: LibraryExercise) => void;
}) {
  const { id, exercise, equipment } = entry;
  const style = areaStyle(exercise.area);
  return (
    <button type="button" className="picker-item" data-exercise-id={id} onClick={() => choose(exercise)}>
      <span className="picker-chip">
        <ExerciseThumbnail id={id} fallback={style.short} />
      </span>
      <span className="picker-copy">
        <strong>{exercise.name}</strong>
        <small>{style.full} · {browse ? (equipment ?? '动作详解')
          : `建议 ${exercise.targetSets} 组 × ${exercise.targetReps}`}</small>
      </span>
      {browse ? <ChevronRight size={17} /> : <Plus size={17} aria-hidden="true" />}
    </button>
  );
});

export function ExercisePicker({
  open,
  onClose,
  onPick,
  areaHint = 'mixed',
  title = '添加动作',
  browse = false,
}: ExercisePickerProps) {
  const [query, setQuery] = useState('');
  const [illustrated, setIllustrated] = useState(false);
  const [catalog, setCatalog] = useState<ExerciseGuide[]>([]);
  const [catalogFailed, setCatalogFailed] = useState(false);
  const [limit, setLimit] = useState(PAGE_SIZE);
  const list = useRef<HTMLDivElement>(null);
  const more = useRef<HTMLButtonElement>(null);
  const savedScroll = useRef(0);
  const loading = !catalog.length && !catalogFailed;

  useEffect(() => {
    if (!open || catalog.length) return;
    let alive = true;
    setCatalogFailed(false);
    loadExerciseCatalog().then(items => {
      if (alive) setCatalog(items);
    }).catch(() => {
      if (alive) setCatalogFailed(true);
    });
    return () => { alive = false; };
  }, [open, catalog.length]);

  const matches = useMemo(() => pickerEntries(catalog, query), [catalog, query]);
  const withImages = useMemo(() => matches.filter(item => hasIllustration(item.id)), [matches]);
  const results = illustrated ? withImages : matches;
  const visible = Math.min(limit, results.length);
  const hasMore = visible < results.length;

  useLayoutEffect(() => {
    const body = list.current?.closest('.sheet-body');
    if (open && body) body.scrollTop = savedScroll.current;
  }, [open, query, illustrated]);

  useEffect(() => {
    const button = more.current;
    const root = button?.closest('.sheet-body');
    if (!open || !hasMore || !button || !root || !window.IntersectionObserver) return;
    const observer = new IntersectionObserver(([entry]) => {
      if (entry.isIntersecting) setLimit(limit + PAGE_SIZE);
    }, { root, rootMargin: '0px 0px 320px 0px' });
    observer.observe(button);
    return () => observer.disconnect();
  }, [open, hasMore, limit, query, illustrated]);

  const search = (value: string) => {
    savedScroll.current = 0;
    setLimit(PAGE_SIZE);
    setQuery(value);
  };
  const close = () => {
    setIllustrated(false);
    search('');
    onClose();
  };
  const choose = useMemo(() => (exercise: LibraryExercise) => {
    if (browse) {
      savedScroll.current = list.current?.closest('.sheet-body')?.scrollTop ?? 0;
    } else {
      setIllustrated(false);
      setQuery('');
      setLimit(PAGE_SIZE);
    }
    onPick(exercise);
    onClose();
  }, [browse, onPick, onClose]);

  const customName = query.trim();
  const customExists = matches.some(({ exercise }) => exercise.name.toLowerCase() === customName.toLowerCase());
  const customArea: Area = areaHint === 'mixed' ? 'other' : areaHint;
  const pickCustom = (event: FormEvent) => {
    event.preventDefault();
    if (!customName) return;
    onPick({ name: customName, area: customArea });
    close();
  };

  return (
    <Sheet open={open} onClose={close} title={title} size="tall" toolbar={
      <div className="picker-toolbar">
        <div className="picker-search">
          <Search size={18} aria-hidden="true" />
          <input
            className="input input-with-icon"
            type="search"
            placeholder="搜索动作、器械或肌群"
            value={query}
            onChange={event => search(event.target.value)}
            aria-label="搜索动作"
            autoFocus={!browse}
          />
        </div>
        <p className="picker-hint" aria-live="polite">
          {loading ? <span>正在加载动作库…</span> : <button type="button" aria-pressed={illustrated}
            className="picker-images-toggle" onClick={() => { search(query); setIllustrated(!illustrated); }}>
            仅看有图 · {withImages.length}
          </button>}
          {!loading && <span>已显示 {visible.toLocaleString('zh-CN')} / {results.length.toLocaleString('zh-CN')}</span>}
        </p>
      </div>
    }>
      {catalogFailed && <p role="alert" className="form-error-box">标准动作库加载失败，可先使用常用动作，联网后重新打开。</p>}
      <div className="picker-list" ref={list}>
        {results.slice(0, visible).map(entry => (
          <ExerciseRow key={entry.id} entry={entry} browse={browse} choose={choose} />
        ))}
        {!results.length && !loading && !catalogFailed && (
          <p className="picker-none">{illustrated && matches.length
            ? <button type="button" className="text-btn" onClick={() => setIllustrated(false)}>暂无配图，查看全部 {matches.length} 个结果</button>
            : <>没有找到“{customName}”{browse ? '，请更换关键词。' : '，可以直接把它加为自定义动作。'}</>}</p>
        )}
      </div>
      {hasMore ? (
        <button type="button" ref={more} className="picker-more" onClick={() => setLimit(limit + PAGE_SIZE)}>
          加载更多
        </button>
      ) : !loading && !catalogFailed && visible > 0 && (
        <p className="picker-end">已显示全部 {visible.toLocaleString('zh-CN')} 个动作</p>
      )}
      {!browse && customName && !customExists && !loading && (
        <form className="picker-custom" onSubmit={pickCustom}>
          <div>
            <small>找不到？</small>
            <strong>添加自定义动作 “{customName}”</strong>
          </div>
          <button type="submit" className="btn btn-dark btn-small">
            <Plus size={16} />
            添加
          </button>
        </form>
      )}
    </Sheet>
  );
}
