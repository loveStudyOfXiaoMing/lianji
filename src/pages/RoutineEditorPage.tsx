import { useEffect, useRef, useState } from 'react';
import {
  ArrowLeft,
  ChevronDown,
  ChevronUp,
  Pencil,
  Plus,
  Sparkles,
  Trash2,
} from 'lucide-react';
import {
  ROUTINE_AREA_OPTIONS,
  areaStyle,
} from '../constants';
import { deleteRoutine } from '../lib/actions';
import { todayISO } from '../lib/date';
import { hasDoneSets } from '../lib/session';
import { uid } from '../lib/id';
import type { ExerciseRecommendation } from '../lib/exerciseAdvisor';
import { useFitness } from '../store';
import type { Area, Routine, RoutineExercise } from '../types';
import { ConfirmSheet } from '../components/Sheet';
import { ExerciseEditSheet } from '../components/ExerciseEditSheet';
import { ExercisePicker } from '../components/ExercisePicker';
import { AiExerciseAdvisorSheet } from '../components/AiExerciseAdvisorSheet';

interface RoutineEditorPageProps {
  routineId: string;
  navigate: (path: string) => void;
}

function newRoutine(): Routine {
  return {
    id: uid('routine'),
    name: '我的训练日',
    area: 'chest',
    note: '',
    exercises: [],
    updatedAt: Date.now(),
  };
}

function recommendedRestSeconds(area: Area): number {
  if (area === 'legs' || area === 'glutes') return 120;
  if (area === 'arms') return 75;
  if (area === 'core' || area === 'cardio') return 60;
  return 90;
}

export function RoutineEditorPage({ routineId, navigate }: RoutineEditorPageProps) {
  const { state, setState, notify } = useFitness();
  const isNew = routineId === 'new';
  const existing = isNew ? undefined : state.routines.find((routine) => routine.id === routineId);
  const [draft, setDraft] = useState<Routine>(() =>
    isNew ? newRoutine() : existing ? { ...existing, exercises: existing.exercises.map((exercise) => ({ ...exercise })) } : newRoutine(),
  );
  const [pickerOpen, setPickerOpen] = useState(false);
  const [advisorOpen, setAdvisorOpen] = useState(false);
  const [editingExerciseId, setEditingExerciseId] = useState<string | null>(null);
  const [deleteOpen, setDeleteOpen] = useState(false);
  const [discardOpen, setDiscardOpen] = useState(false);
  const initialJson = useRef<string | null>(null);
  if (initialJson.current === null) initialJson.current = JSON.stringify(draft);

  useEffect(() => {
    try {
      if (sessionStorage.getItem('lianji.open-advisor') === '1') {
        sessionStorage.removeItem('lianji.open-advisor');
        setAdvisorOpen(true);
      }
    } catch {
      // 没有 sessionStorage 时从编辑页里的「AI 推荐」按钮进入即可。
    }
  }, []);

  const editingExercise = draft.exercises.find((exercise) => exercise.id === editingExerciseId) ?? null;
  const dirty = JSON.stringify(draft) !== initialJson.current;
  const style = areaStyle(draft.area);
  const totalSets = draft.exercises.reduce((sum, exercise) => sum + exercise.targetSets, 0);
  const cycleUses = state.schedule.cycle.filter((item) => item.routineId === draft.id).length;

  const notFound = !isNew && !existing;

  const updateExercise = (updated: RoutineExercise) => {
    setDraft((current) => ({
      ...current,
      exercises: current.exercises.map((exercise) =>
        exercise.id === updated.id ? updated : exercise,
      ),
    }));
  };

  const removeExercise = (id: string) => {
    setDraft((current) => ({
      ...current,
      exercises: current.exercises.filter((exercise) => exercise.id !== id),
    }));
  };

  const moveExercise = (index: number, direction: -1 | 1) => {
    const target = index + direction;
    if (target < 0 || target >= draft.exercises.length) return;
    setDraft((current) => {
      const exercises = current.exercises.slice();
      [exercises[index], exercises[target]] = [exercises[target], exercises[index]];
      return { ...current, exercises };
    });
  };

  const handlePick = (
    picked:
      | {
          name: string;
          area: Area;
          targetSets: number;
          targetReps: string;
          targetWeight: number | null;
          restSec: number;
        }
      | { name: string; area: Area },
  ) => {
    const defaults =
      'targetSets' in picked
        ? picked
        : { ...picked, targetSets: 3, targetReps: '10', targetWeight: null, restSec: 90 };
    const exercise: RoutineExercise = {
      id: uid('routine-ex'),
      name: defaults.name,
      area: defaults.area,
      targetSets: defaults.targetSets,
      targetReps: defaults.targetReps,
      targetWeight: defaults.targetWeight,
      restSec: defaults.restSec,
    };
    setDraft((current) => ({ ...current, exercises: [...current.exercises, exercise] }));
    setEditingExerciseId(exercise.id);
  };

  const applyRecommendations = (items: ExerciseRecommendation[]) => {
    const existing = new Set(draft.exercises.map((exercise) => exercise.name.trim().toLowerCase()));
    const additions: RoutineExercise[] = [];
    for (const item of items) {
      const name = item.guide.name.trim();
      const key = name.toLowerCase();
      if (!name || existing.has(key)) continue;
      existing.add(key);
      additions.push({
        id: uid('routine-ex'),
        name,
        area: item.guide.area,
        targetSets: item.sets,
        targetReps: item.reps,
        targetWeight: null,
        restSec: recommendedRestSeconds(item.guide.area),
      });
    }
    if (additions.length) {
      setDraft((current) => ({ ...current, exercises: [...current.exercises, ...additions] }));
      notify(`已把 ${additions.length} 个动作加入模板，记得保存`, 'success');
    } else {
      notify('推荐的动作已经在模板里了', 'warn');
    }
    setAdvisorOpen(false);
  };

  const attemptBack = () => {
    if (dirty) setDiscardOpen(true);
    else navigate('/settings/plan');
  };

  const save = () => {
    const cleanName = draft.name.trim();
    if (!cleanName) {
      notify('先给这个模板起个名字吧', 'warn');
      return;
    }
    const saved: Routine = { ...draft, name: cleanName, updatedAt: Date.now() };
    const today = todayISO();
    setState((prev) => {
      const exists = prev.routines.some((routine) => routine.id === saved.id);
      return {
        ...prev,
        // Discard only today's untouched auto-generated preview. A started or
        // edited workout is a snapshot and must survive template changes.
        sessions: prev.sessions.filter(session => !(
          session.date === today && session.routineId === saved.id && session.startedAt == null &&
          session.createdAt === session.updatedAt && !session.note && !hasDoneSets(session)
        )),
        routines: exists
          ? prev.routines.map((routine) => (routine.id === saved.id ? saved : routine))
          : [...prev.routines, saved],
      };
    });
    initialJson.current = JSON.stringify(saved);
    notify('模板已保存', 'success');
    navigate('/settings/plan');
  };

  const confirmDelete = () => {
    setState((prev) => deleteRoutine(prev, draft.id));
    setDeleteOpen(false);
    notify('模板已删除，历史训练记录仍保留');
    navigate('/settings/plan');
  };

  if (notFound) {
    return (
      <div className="page narrow-page">
        <button type="button" className="back-link" onClick={() => navigate('/settings/plan')}>
          <ArrowLeft size={18} />
          返回训练计划
        </button>
        <div className="card empty-panel">
          <h2>找不到这个模板</h2>
          <p>它可能已经被删除。你的历史训练记录不会受影响。</p>
          <button type="button" className="btn btn-primary" onClick={() => navigate('/settings/plan')}>
            回到训练计划
          </button>
        </div>
      </div>
    );
  }

  return (
    <div className="page routine-editor-page">
      <div className="editor-top">
        <button type="button" className="back-link" onClick={attemptBack}>
          <ArrowLeft size={18} />
          计划</button>
        <h1>{isNew ? '新建模板' : '编辑模板'}</h1>
        <button type="button" className="btn btn-primary btn-small editor-top-save" onClick={save}>
          保存
        </button>
      </div>

      <section className="routine-preview">
        <div className="routine-preview-mark" style={{ background: style.color }}>
          {style.short}
        </div>
        <div className="routine-preview-copy">
          <h2>{draft.name.trim() || '未命名模板'}</h2>
          <p>
            {draft.exercises.length} 个动作 · {totalSets} 组
            {dirty && <span className="unsaved-dot"> · 未保存</span>}
          </p>
        </div>

      </section>

      <div className="editor-grid">
        <section className="card editor-card">
          <div className="section-heading">
            <div>
              <h2>基本信息</h2>
            </div>
          </div>
          <div className="form-stack">
            <div className="field">
              <label htmlFor="routine-name">模板名称</label>
              <input
                id="routine-name"
                className="input"
                value={draft.name}
                maxLength={24}
                placeholder="例如：胸日 · 推力"
                onChange={(event) => setDraft({ ...draft, name: event.target.value })}
              />
            </div>
            <div className="field">
              <label>训练部位</label>
              <div className="chip-wrap" role="group" aria-label="选择模板部位">
                {ROUTINE_AREA_OPTIONS.map((option) => {
                  const optionStyle = areaStyle(option);
                  const active = option === draft.area;
                  return (
                    <button
                      key={option}
                      type="button"
                      className={`area-chip ${active ? 'is-active' : ''}`}
                      style={
                        active
                          ? { background: optionStyle.soft, color: optionStyle.ink, borderColor: optionStyle.color }
                          : undefined
                      }
                      aria-pressed={active}
                      onClick={() => setDraft({ ...draft, area: option })}
                    >
                      <i style={{ background: optionStyle.color }} />
                      {optionStyle.full}
                    </button>
                  );
                })}
              </div>
            </div>
            <div className="field">
              <label htmlFor="routine-note">给自己的提示 <span className="label-optional">选填</span></label>
              <textarea
                id="routine-note"
                className="input textarea"
                rows={2}
                maxLength={120}
                placeholder="例如：推起时沉肩，每组留 1–2 次余力。"
                value={draft.note ?? ''}
                onChange={(event) => setDraft({ ...draft, note: event.target.value })}
              />
            </div>
          </div>
        </section>

        <section className="card editor-card editor-exercises-card">
          <div className="section-heading">
            <div>
              <h2>动作与目标</h2>
            </div>
            <div className="editor-heading-actions">
              <button
                type="button"
                className="btn btn-dark btn-small advisor-open-btn"
                onClick={() => setAdvisorOpen(true)}
              >
                <Sparkles size={15} />
                AI 推荐
              </button>
              <button type="button" className="btn btn-soft btn-small" onClick={() => setPickerOpen(true)}>
                <Plus size={16} />
                添加动作
              </button>
            </div>
          </div>
          {draft.exercises.length === 0 ? (
            <div className="editor-empty">
              <div className="editor-empty-icon"><Plus size={22} /></div>
              <strong>还没有动作</strong>
              <p>从动作库挑选、让 AI 推荐，或直接输入自己的动作名称。</p>
              <button type="button" className="btn btn-dark btn-small" onClick={() => setPickerOpen(true)}>
                添加第一个动作
              </button>
            </div>
          ) : (
            <div className="editor-exercise-list">
              {draft.exercises.map((exercise, index) => {
                const exStyle = areaStyle(exercise.area);
                return (
                  <div className="editor-exercise" key={exercise.id}>
                    <span className="editor-order">{String(index + 1).padStart(2, '0')}</span>
                    <button
                      type="button"
                      className="editor-exercise-main"
                      onClick={() => setEditingExerciseId(exercise.id)}
                    >
                      <span className="editor-exercise-title">
                        <i style={{ background: exStyle.color }} />
                        {exercise.name}
                      </span>
                      <small>
                        {exercise.targetSets} 组 × {exercise.targetReps}
                        {exercise.targetWeight != null ? ` · ${exercise.targetWeight} kg` : ' · 自重 / 未设重量'}
                      </small>
                    </button>
                    <div className="editor-exercise-actions">
                      <button
                        type="button"
                        className="icon-btn icon-btn-small"
                        onClick={() => moveExercise(index, -1)}
                        disabled={index === 0}
                        aria-label={`上移 ${exercise.name}`}
                      >
                        <ChevronUp size={16} />
                      </button>
                      <button
                        type="button"
                        className="icon-btn icon-btn-small"
                        onClick={() => moveExercise(index, 1)}
                        disabled={index === draft.exercises.length - 1}
                        aria-label={`下移 ${exercise.name}`}
                      >
                        <ChevronDown size={16} />
                      </button>
                      <button
                        type="button"
                        className="icon-btn icon-btn-small"
                        onClick={() => setEditingExerciseId(exercise.id)}
                        aria-label={`编辑 ${exercise.name}`}
                      >
                        <Pencil size={15} />
                      </button>
                    </div>
                  </div>
                );
              })}
            </div>
          )}
          {draft.exercises.length > 0 && (
            <button type="button" className="add-row-btn" onClick={() => setPickerOpen(true)}>
              <Plus size={17} />
              再加一个动作
            </button>
          )}
        </section>
      </div>

      {!isNew && (
        <button type="button" className="editor-delete-link" onClick={() => setDeleteOpen(true)}>
          <Trash2 size={16} />
          删除这个模板
        </button>
      )}
      <div className="editor-bottom-bar">
        <button type="button" className="btn btn-ghost" onClick={attemptBack}>取消</button>
        <button type="button" className="btn btn-primary btn-wide" onClick={save}>
          保存模板
        </button>
      </div>

      <ExercisePicker
        open={pickerOpen}
        onClose={() => setPickerOpen(false)}
        onPick={handlePick}
        areaHint={draft.area}
        title="给模板添加动作"
      />
      <AiExerciseAdvisorSheet
        open={advisorOpen}
        onClose={() => setAdvisorOpen(false)}
        onApply={applyRecommendations}
        existingNames={draft.exercises.map((exercise) => exercise.name)}
        areaHint={draft.area}
      />
      <ExerciseEditSheet
        open={!!editingExerciseId}
        onClose={() => setEditingExerciseId(null)}
        exercise={editingExercise}
        onSave={updateExercise}
        onDelete={removeExercise}
      />
      <ConfirmSheet
        open={discardOpen}
        onClose={() => setDiscardOpen(false)}
        title="放弃未保存的改动？"
        confirmLabel="放弃并返回"
        danger
        onConfirm={() => {
          setDiscardOpen(false);
          navigate('/settings/plan');
        }}
      >
        <p>这个模板的改动还没有保存，离开后会丢失。</p>
      </ConfirmSheet>
      <ConfirmSheet
        open={deleteOpen}
        onClose={() => setDeleteOpen(false)}
        title="删除这个模板？"
        confirmLabel="删除模板"
        danger
        onConfirm={confirmDelete}
      >
        <p>
          {cycleUses > 0
            ? `它在当前周期里出现了 ${cycleUses} 次。删除后这些位置会变成休息日，你可以稍后在周期里重新安排。`
            : '删除后无法恢复。'}
          已经记录的训练会原样保留。
        </p>
        <div className="confirm-note">{draft.name}</div>
      </ConfirmSheet>
    </div>
  );
}
