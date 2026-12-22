import { useEffect, useRef, useState } from 'react';
import { LoaderCircle, ShieldCheck, Sparkles } from 'lucide-react';
import { areaStyle } from '../constants';
import {
  suggestExercisesForRoutine,
  type AdvisorResult,
  type ExerciseRecommendation,
} from '../lib/exerciseAdvisor';
import { useFitness } from '../store';
import type { AreaOrMixed } from '../types';
import { Sheet } from './Sheet';

interface AiExerciseAdvisorSheetProps {
  open: boolean;
  onClose: () => void;
  onApply: (items: ExerciseRecommendation[]) => void;
  existingNames: string[];
  areaHint: AreaOrMixed;
}

const EXAMPLES = [
  '家里只有哑铃，想练胸和肩，40 分钟',
  '健身房练背，想兼顾手臂，5 个动作',
  '在家自重练核心，膝盖友好一点',
];
const COUNT_OPTIONS = [3, 5, 7];

function defaultRequirement(areaHint: AreaOrMixed): string {
  if (areaHint === 'mixed' || areaHint === 'other') return '';
  return `主要想练${areaStyle(areaHint).full}`;
}

export function AiExerciseAdvisorSheet({
  open,
  onClose,
  onApply,
  existingNames,
  areaHint,
}: AiExerciseAdvisorSheetProps) {
  const { state } = useFitness();
  const [requirements, setRequirements] = useState('');
  const [count, setCount] = useState(5);
  const [loading, setLoading] = useState(false);
  const [result, setResult] = useState<AdvisorResult | null>(null);
  const [error, setError] = useState('');
  const [selectedIds, setSelectedIds] = useState<Set<string>>(() => new Set());
  const abortRef = useRef<AbortController | null>(null);
  const wasOpenRef = useRef(false);

  const configured = !!state.settings.deepseek.apiKey.trim();

  useEffect(() => {
    if (!open) {
      abortRef.current?.abort();
      abortRef.current = null;
      wasOpenRef.current = false;
      return;
    }
    if (!wasOpenRef.current) {
      wasOpenRef.current = true;
      setRequirements(defaultRequirement(areaHint));
      setCount(5);
      setLoading(false);
      setResult(null);
      setError('');
      setSelectedIds(new Set());
    }
    return () => {
      abortRef.current?.abort();
      abortRef.current = null;
    };
  }, [open, areaHint]);

  const close = () => {
    abortRef.current?.abort();
    abortRef.current = null;
    onClose();
  };

  const editRequirements = (value: string) => {
    setRequirements(value);
    setError('');
    if (result) {
      setResult(null);
      setSelectedIds(new Set());
    }
  };

  const generate = async () => {
    const text = requirements.trim();
    if (!text) {
      setError('先写一点你的要求，比如想练哪里、有什么器械、练多久。');
      return;
    }
    if (!configured) return;
    abortRef.current?.abort();
    const controller = new AbortController();
    abortRef.current = controller;
    setLoading(true);
    setError('');
    setResult(null);
    setSelectedIds(new Set());
    try {
      const response = await suggestExercisesForRoutine(state.settings.deepseek, {
        requirements: text,
        count,
        existingNames,
        areaHint,
        signal: controller.signal,
      });
      if (controller.signal.aborted) return;
      setResult(response);
      setSelectedIds(new Set(response.items.map((item) => item.guide.id)));
    } catch (requestError) {
      if (controller.signal.aborted) return;
      setError(
        requestError instanceof Error
          ? requestError.message
          : '推荐失败了，请稍后再试一次。',
      );
    } finally {
      if (abortRef.current === controller) {
        abortRef.current = null;
        setLoading(false);
      }
    }
  };

  const toggle = (id: string) => {
    setSelectedIds((previous) => {
      const next = new Set(previous);
      if (next.has(id)) next.delete(id);
      else next.add(id);
      return next;
    });
  };

  const apply = () => {
    if (!result) return;
    const chosen = result.items.filter((item) => selectedIds.has(item.guide.id));
    if (!chosen.length) return;
    onApply(chosen);
    close();
  };

  const selectedCount = result
    ? result.items.filter((item) => selectedIds.has(item.guide.id)).length
    : 0;

  return (
    <Sheet
      open={open}
      onClose={close}
      eyebrow="DEEPSEEK · EXERCISE ADVISOR"
      title="让 AI 推荐动作"
      size="tall"
      footer={
        result ? (
          <button
            type="button"
            className="btn btn-primary btn-block advisor-apply-btn"
            onClick={apply}
            disabled={selectedCount === 0 || loading}
          >
            应用到模板（{selectedCount} 个动作）
          </button>
        ) : undefined
      }
    >
      <div className="advisor-intro">
        <span className="advisor-intro-icon"><Sparkles size={21} /></span>
        <div>
          <strong>说说你想怎么练。</strong>
          <p>
            告诉 DeepSeek 目标部位、可用器械、时长和偏好，它只会从 1,324 个标准动作里挑选，并给出建议组数、次数和理由。
          </p>
        </div>
      </div>

      {!configured && (
        <div className="advisor-config-callout" role="note">
          <strong>还没有配置 DeepSeek API Key</strong>
          <p>先到「设置 → 智能辅助 → DeepSeek」填写并测试连接，再回来让 AI 推荐。</p>
        </div>
      )}

      <div className="advisor-form">
        <label htmlFor="advisor-requirements">你的要求</label>
        <textarea
          id="advisor-requirements"
          className="input textarea advisor-textarea"
          rows={4}
          maxLength={400}
          placeholder="例如：家里只有哑铃和弹力带，想练胸和肩，40 分钟，每个动作 3–4 组，膝盖不太舒服。"
          value={requirements}
          onChange={(event) => editRequirements(event.target.value)}
        />
        <div className="advisor-examples" aria-label="示例要求">
          <span>没想好？点一句试试</span>
          <div>
            {EXAMPLES.map((example) => (
              <button
                key={example}
                type="button"
                className="advisor-example"
                onClick={() => editRequirements(example)}
              >
                {example}
              </button>
            ))}
          </div>
        </div>
        <div className="advisor-count-row">
          <span id="advisor-count-label">想推荐几个动作</span>
          <div className="advisor-count-options" role="group" aria-labelledby="advisor-count-label">
            {COUNT_OPTIONS.map((option) => (
              <button
                key={option}
                type="button"
                className={`advisor-count-btn ${count === option ? 'is-active' : ''}`}
                aria-pressed={count === option}
                onClick={() => setCount(option)}
              >
                {option} 个
              </button>
            ))}
          </div>
        </div>
      </div>

      {error && <div className="form-error-box" role="alert">{error}</div>}

      <button
        type="button"
        className="btn btn-primary btn-block advisor-generate-btn"
        onClick={() => void generate()}
        disabled={loading || !configured}
      >
        {loading ? (
          <>
            <LoaderCircle size={17} className="spin" />
            正在挑选动作…
          </>
        ) : (
          <>
            <Sparkles size={17} />
            {result ? '重新生成推荐' : '生成推荐'}
          </>
        )}
      </button>

      {loading && (
        <p className="advisor-loading-note" role="status">
          DeepSeek 正在阅读动作目录，通常需要几秒到半分钟。请保持页面打开。
        </p>
      )}

      {result && (
        <section className="advisor-results" aria-label="推荐结果">
          <div className="advisor-results-head">
            <div>
              <p className="eyebrow">YOUR PICKS</p>
              <h3>推荐结果</h3>
            </div>
            <span className="advisor-selected-count">已选 {selectedCount}/{result.items.length}</span>
          </div>
          {result.summary && <p className="advisor-summary">{result.summary}</p>}
          <div className="advisor-rec-list">
            {result.items.map((item) => {
              const checked = selectedIds.has(item.guide.id);
              const itemStyle = areaStyle(item.guide.area);
              return (
                <label
                  key={item.guide.id}
                  className={`advisor-rec ${checked ? 'is-selected' : ''}`}
                >
                  <input
                    type="checkbox"
                    checked={checked}
                    onChange={() => toggle(item.guide.id)}
                  />
                  <span className="advisor-rec-body">
                    <span className="advisor-rec-title">
                      <strong>{item.guide.name}</strong>
                      <i>{item.sets} 组 × {item.reps}</i>
                    </span>
                    <span className="advisor-rec-meta">
                      <span style={{ background: itemStyle.soft, color: itemStyle.ink }}>
                        {itemStyle.full}
                      </span>
                      {item.guide.equipment} · 目标 {item.guide.target}
                    </span>
                    {item.reason && <span className="advisor-rec-reason">{item.reason}</span>}
                  </span>
                </label>
              );
            })}
          </div>
          <p className="advisor-outcome-note">
            应用到模板会追加到当前模板末尾，不覆盖已有动作；重复动作会自动跳过。应用后还要点「保存」。
          </p>
          <p className="advisor-disclaimer">
            <ShieldCheck size={14} />
            <span>
              AI 推荐只根据动作目录和你的描述，不是医疗建议。疼痛、伤病或孕产情况请先咨询医生或康复师；实际重量和次数请按自己的能力调整。
            </span>
          </p>
        </section>
      )}

      <p className="advisor-privacy-note">
        会发送：你的要求、当前模板已有的动作名称，以及动作目录里的编号、名称、部位和器械。不会发送训练记录、体重、昵称或 API Key。
      </p>
    </Sheet>
  );
}
