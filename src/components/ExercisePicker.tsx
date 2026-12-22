import { useEffect, useMemo, useState, type FormEvent } from 'react';
import { Plus, Search } from 'lucide-react';
import { Sheet } from './Sheet';
import { areaStyle } from '../constants';
import { searchLibrary, type LibraryExercise } from '../data/library';
import {
  EXERCISE_GUIDE_ALIASES,
  EXERCISE_GUIDE_COUNT,
  searchExerciseCatalog,
  type ExerciseGuide,
} from '../lib/exerciseGuides';
import type { Area, AreaOrMixed } from '../types';

interface ExercisePickerProps {
  open: boolean;
  onClose: () => void;
  onPick: (exercise: LibraryExercise | { name: string; area: Area }) => void;
  areaHint?: AreaOrMixed;
  title?: string;
}

const EMPTY_CATALOG = { items: [] as ExerciseGuide[], total: 0 };

export function ExercisePicker({
  open,
  onClose,
  onPick,
  areaHint = 'mixed',
  title = '添加动作',
}: ExercisePickerProps) {
  const [query, setQuery] = useState('');
  const [catalog, setCatalog] = useState<{ items: ExerciseGuide[]; total: number }>(EMPTY_CATALOG);
  const [catalogLoading, setCatalogLoading] = useState(false);

  useEffect(() => {
    if (open) setQuery('');
  }, [open]);

  const curated = useMemo(() => searchLibrary(query), [query]);

  useEffect(() => {
    if (!open || !query.trim()) {
      setCatalog(EMPTY_CATALOG);
      setCatalogLoading(false);
      return;
    }
    let alive = true;
    setCatalogLoading(true);
    setCatalog(EMPTY_CATALOG);
    const exclude = new Set(
      curated
        .map((item) => EXERCISE_GUIDE_ALIASES[item.name])
        .filter((id): id is string => Boolean(id)),
    );
    searchExerciseCatalog(query, exclude, 60)
      .then((result) => {
        if (alive) setCatalog(result);
      })
      .catch(() => {
        if (alive) setCatalog(EMPTY_CATALOG);
      })
      .finally(() => {
        if (alive) setCatalogLoading(false);
      });
    return () => {
      alive = false;
    };
  }, [open, query, curated]);

  const results = useMemo<LibraryExercise[]>(
    () => [
      ...curated,
      ...catalog.items.map((guide) => ({
        name: guide.name,
        area: guide.area,
        targetSets: 3,
        targetReps: '10',
        targetWeight: null,
        restSec: 90,
      })),
    ],
    [curated, catalog],
  );

  const customName = query.trim();
  const customExists = results.some((item) => item.name.toLowerCase() === customName.toLowerCase());
  const customArea: Area = areaHint === 'mixed' ? 'other' : areaHint;

  const pickCustom = (event?: FormEvent) => {
    event?.preventDefault();
    if (!customName) return;
    onPick({ name: customName, area: customArea });
    onClose();
  };

  return (
    <Sheet open={open} onClose={onClose} title={title} eyebrow="EXERCISE LIBRARY" size="tall">
      <div className="picker-search">
        <Search size={18} aria-hidden="true" />
        <input
          className="input input-with-icon"
          type="search"
          placeholder="搜索动作，例如：卧推、划船、深蹲"
          value={query}
          onChange={(event) => setQuery(event.target.value)}
          aria-label="搜索动作"
          autoFocus
        />
      </div>
      <p className="picker-hint">
        {query.trim()
          ? `在常用动作和 ${EXERCISE_GUIDE_COUNT.toLocaleString('zh-CN')} 个标准动作里搜索；选中后带入 3 组 × 10 次的起始目标，随时可改。`
          : `精选常用动作；输入关键词可搜索 ${EXERCISE_GUIDE_COUNT.toLocaleString('zh-CN')} 个标准动作和中文步骤。`}
      </p>
      <div className="picker-list">
        {results.map((exercise) => {
          const style = areaStyle(exercise.area);
          const fromCurated = curated.some((item) => item.name === exercise.name);
          return (
            <button
              type="button"
              className="picker-item"
              key={exercise.name}
              onClick={() => {
                onPick(exercise);
                onClose();
              }}
            >
              <span className="picker-chip" style={{ background: style.soft, color: style.ink }}>
                {style.short}
              </span>
              <span className="picker-copy">
                <strong>{exercise.name}</strong>
                <small>
                  {style.full} ·{' '}
                  {fromCurated
                    ? `建议 ${exercise.targetSets} 组 × ${exercise.targetReps}`
                    : '3 组 × 10 次起步 · 点开后看「怎么练」'}
                </small>
              </span>
              <Plus size={17} aria-hidden="true" />
            </button>
          );
        })}
        {catalogLoading && (
          <p className="picker-none">正在查标准动作库…</p>
        )}
        {!results.length && !catalogLoading && (
          <p className="picker-none">没有找到“{customName}”，可以直接把它加为自定义动作。</p>
        )}
      </div>
      {catalog.total > catalog.items.length && (
        <p className="picker-more">
          还有 {catalog.total - catalog.items.length} 个结果，继续输入关键词缩小范围。
        </p>
      )}
      {customName && !customExists && !catalogLoading && (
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
