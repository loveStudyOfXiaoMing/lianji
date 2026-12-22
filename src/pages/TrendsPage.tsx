import {
  useEffect,
  useMemo,
  useRef,
  useState,
} from 'react';
import {
  ArrowRight,
  BrainCircuit,
  Check,
  CircleAlert,
  Copy,
  KeyRound,
  LoaderCircle,
  Plus,
  Scale,
  Sparkles,
  Trash2,
} from 'lucide-react';
import { areaStyle, DEEPSEEK_MODELS } from '../constants';
import { addAiReport, deleteAiReport } from '../lib/actions';
import {
  addDays,
  shortDate,
  timeAgo,
  todayISO,
} from '../lib/date';
import { requestTrainingReview } from '../lib/deepseek';
import {
  areaDistribution,
  latestWeighIn,
  sortedWeighIns,
  topLifts,
  trainingTotals,
  weeklyBuckets,
  weightGoalText,
  weightRangeStats,
  weightSeries,
} from '../lib/stats';
import { sessionVolumeLabel } from '../lib/session';
import { useFitness } from '../store';
import {
  LiftList,
  MuscleBars,
  WeeklyBars,
  WeightChart,
  WeightDelta,
} from '../components/Charts';
import { MarkdownLite } from '../components/MarkdownLite';
import { TrainingHeatmap } from '../components/TrainingHeatmap';
import { WeightSheet } from '../components/WeightSheet';

interface TrendsPageProps {
  today: string;
  navigate: (path: string) => void;
}

function modelLabel(model: string): string {
  return DEEPSEEK_MODELS.find((entry) => entry.id === model)?.name.split(' · ')[0] ?? model;
}

export function TrendsPage({ today, navigate }: TrendsPageProps) {
  const { state, setState, notify } = useFitness();
  const [metric, setMetric] = useState<'sets' | 'volume'>('sets');
  const [weightRange, setWeightRange] = useState<30 | 90 | 0>(90);
  const [weightOpen, setWeightOpen] = useState(false);
  const [weightDate, setWeightDate] = useState(today);
  const [aiRange, setAiRange] = useState(28);
  const [aiLoading, setAiLoading] = useState(false);
  const [aiError, setAiError] = useState('');
  const [selectedReportId, setSelectedReportId] = useState<string | null>(null);
  const abortRef = useRef<AbortController | null>(null);

  useEffect(
    () => () => {
      abortRef.current?.abort();
    },
    [],
  );

  const totals = useMemo(
    () => trainingTotals(state.sessions, addDays(today, -27), today),
    [state.sessions, today],
  );
  const buckets = useMemo(() => weeklyBuckets(state.sessions, today, 8), [state.sessions, today]);
  const slices = useMemo(
    () => areaDistribution(state.sessions, addDays(today, -27), today),
    [state.sessions, today],
  );
  const lifts = useMemo(() => topLifts(state.sessions, addDays(today, -89), today, 4), [state.sessions, today]);
  const weightPoints = useMemo(
    () => weightSeries(state.weighIns, weightRange === 0 ? 3650 : weightRange, today),
    [state.weighIns, weightRange, today],
  );
  const latest = latestWeighIn(state.weighIns);
  const weight30 = weightRangeStats(state.weighIns, 30, today);
  const sortedWeights = sortedWeighIns(state.weighIns);
  const recentWeights = sortedWeights.slice(-3).reverse();
  const goalText = latest ? weightGoalText(latest.weight, state.settings.goalWeight) : null;
  const configured = !!state.settings.deepseek.apiKey.trim();
  const reports = state.aiReports;
  const selectedReport = reports.find((report) => report.id === selectedReportId) ?? reports[0] ?? null;

  const openWeight = (date: string) => {
    setWeightDate(date);
    setWeightOpen(true);
  };

  const generate = async () => {
    if (!configured || aiLoading) return;
    abortRef.current?.abort();
    const controller = new AbortController();
    abortRef.current = controller;
    setAiLoading(true);
    setAiError('');
    try {
      const { content } = await requestTrainingReview(state, aiRange, {
        signal: controller.signal,
        today,
      });
      setState((prev) =>
        addAiReport(prev, {
          createdAt: Date.now(),
          content,
          model: state.settings.deepseek.model,
          rangeDays: aiRange,
        }),
      );
      setSelectedReportId(null);
      notify('DeepSeek 复盘已生成', 'success');
    } catch (error) {
      if (!controller.signal.aborted) {
        setAiError(error instanceof Error ? error.message : '分析失败，请稍后再试。');
      }
    } finally {
      if (abortRef.current === controller) {
        abortRef.current = null;
        setAiLoading(false);
      }
    }
  };

  const cancelGenerate = () => {
    abortRef.current?.abort();
    abortRef.current = null;
    setAiLoading(false);
  };

  const copyReport = async (content: string) => {
    try {
      await navigator.clipboard.writeText(content);
      notify('复盘已复制', 'success');
    } catch {
      notify('当前浏览器不允许读取剪贴板，请长按文字复制', 'warn');
    }
  };

  const removeReport = (id: string) => {
    setState((prev) => deleteAiReport(prev, id));
    setSelectedReportId(null);
    notify('这份复盘已删除');
  };

  return (
    <div className="page trends-page">
      <header className="page-intro">
        <p className="eyebrow">PROGRESS · 看见每一分进步</p>
        <h1>稳定，比一次练狠更重要。</h1>
        <p className="page-sub">这里只展示已完成的组；体重看趋势，不被单日起伏牵着走。</p>
      </header>

      <section className="trends-hero">
        <span className="trends-hero-ghost" aria-hidden="true">28D</span>
        <div className="trends-hero-copy">
          <p className="eyebrow">LAST 28 DAYS</p>
          <h2>{totals.trainingDays > 0 ? '训练，正在留下形状。' : '从第一组开始。'}</h2>
          <p>
            {totals.trainingDays > 0
              ? `你完成了 ${totals.completedSessions} 次完整训练${totals.trainingDays > totals.completedSessions ? `，还有 ${totals.trainingDays - totals.completedSessions} 天留有未完成记录` : ''}。`
              : '完成一组并勾选，它就会成为这里的第一笔数据。'}
          </p>
        </div>
        <div className="trends-hero-stats">
          <div><strong>{totals.trainingDays}</strong><span>训练日</span></div>
          <div><strong>{totals.sets}</strong><span>完成组数</span></div>
          <div><strong>{sessionVolumeLabel(totals.volume).replace(' kg', '')}</strong><span>总容量</span></div>
        </div>
      </section>

      <div className="trends-top-grid">
        <section className="card heatmap-card">
          <div className="section-heading">
            <div>
              <p className="eyebrow">CONSISTENCY</p>
              <h2>最近 12 周</h2>
            </div>
            <span className="count-pill">按完成组数</span>
          </div>
          <TrainingHeatmap state={state} today={today} />
          <p className="card-footnote">颜色区分训练部位，颜色越深表示当天完成的组数越多。空白只代表还没有记录。</p>
        </section>

        <section className="card weekly-card">
          <div className="section-heading weekly-head">
            <div>
              <p className="eyebrow">LOAD</p>
              <h2>八周训练量</h2>
            </div>
            <div className="segmented" role="group" aria-label="切换训练量指标">
              <button type="button" className={metric === 'sets' ? 'is-active' : ''} onClick={() => setMetric('sets')}>组数</button>
              <button type="button" className={metric === 'volume' ? 'is-active' : ''} onClick={() => setMetric('volume')}>容量</button>
            </div>
          </div>
          <WeeklyBars buckets={buckets} metric={metric} />
          <p className="card-footnote">
            {metric === 'sets' ? '按每周一至周日统计已完成组数。' : '容量 = Σ(重量 × 次数)，自重动作不进入容量。'}
          </p>
        </section>
      </div>

      <section className="card weight-panel">
        <div className="section-heading weight-head">
          <div>
            <p className="eyebrow">BODY TREND</p>
            <h2>体重趋势</h2>
          </div>
          <div className="weight-head-actions">
            <div className="segmented" role="group" aria-label="体重时间范围">
              <button type="button" className={weightRange === 30 ? 'is-active' : ''} onClick={() => setWeightRange(30)}>30 天</button>
              <button type="button" className={weightRange === 90 ? 'is-active' : ''} onClick={() => setWeightRange(90)}>90 天</button>
              <button type="button" className={weightRange === 0 ? 'is-active' : ''} onClick={() => setWeightRange(0)}>全部</button>
            </div>
            <button type="button" className="btn btn-dark btn-small" onClick={() => openWeight(today)}>
              <Plus size={16} />
              记录体重
            </button>
          </div>
        </div>
        <div className="weight-layout">
          <div className="weight-chart-panel">
            <WeightChart points={weightPoints} goalWeight={state.settings.goalWeight} />
          </div>
          <div className="weight-side">
            <div className="weight-current">
              <p className="eyebrow">LATEST</p>
              {latest ? (
                <>
                  <strong>{latest.weight}<small> kg</small></strong>
                  <p>{shortDate(latest.date)} · {latest.source === 'opengym' ? 'OpenGym 同步' : '本机记录'}</p>
                </>
              ) : (
                <>
                  <strong className="is-empty">—</strong>
                  <p>还没有体重记录</p>
                </>
              )}
            </div>
            <div className="weight-stat-row">
              <span>近 30 天变化</span>
              <WeightDelta delta={weight30.delta} />
            </div>
            <div className="weight-stat-row">
              <span>目标体重</span>
              <strong>{state.settings.goalWeight != null ? `${state.settings.goalWeight} kg` : '未设置'}</strong>
            </div>
            {goalText && <p className="weight-goal-text">{goalText}</p>}
            {recentWeights.length > 0 && (
              <div className="weight-recent-list">
                <p className="eyebrow">RECENT</p>
                {recentWeights.map((entry) => (
                  <button
                    type="button"
                    className="weight-recent-row"
                    key={entry.id}
                    onClick={() => openWeight(entry.date)}
                  >
                    <span>{shortDate(entry.date)}{entry.source === 'opengym' ? ' · OG' : ''}</span>
                    <strong>{entry.weight} kg</strong>
                    <ArrowRight size={14} />
                  </button>
                ))}
              </div>
            )}
          </div>
        </div>
      </section>

      <div className="trends-two-grid">
        <section className="card muscle-card">
          <div className="section-heading">
            <div>
              <p className="eyebrow">BALANCE</p>
              <h2>近 28 天肌群分布</h2>
            </div>
            <span className="count-pill">{totals.sets} 组</span>
          </div>
          <MuscleBars slices={slices} />
          {slices.length > 0 && (
            <p className="card-footnote">
              {slices[0].percent >= 0.55
                ? `${slices[0].label}占比最高，留意其它部位是否排得够。`
                : '目前各部位分配比较均衡，继续保持。'}
              按完成组数统计。
            </p>
          )}
        </section>
        <section className="card lifts-card">
          <div className="section-heading">
            <div>
              <p className="eyebrow">STRENGTH</p>
              <h2>力量估算 · 近 90 天</h2>
            </div>
          </div>
          <LiftList lifts={lifts} />
          <p className="card-footnote">1RM 为 Epley 公式估算（重量 × (1 + 次数 ÷ 30)），只适合观察趋势，不是真实极限测试。</p>
        </section>
      </div>

      <section className="ai-coach-card" id="ai-review">
        <div className="ai-coach-glow" aria-hidden="true" />
        <div className="ai-coach-head">
          <span className="ai-coach-icon"><BrainCircuit size={25} /></span>
          <div>
            <p className="eyebrow">DEEPSEEK · AI REVIEW</p>
            <h2>把数据，变成下一步。</h2>
            <p>让 DeepSeek 读最近一段时间的训练摘要，给你一份不空泛的复盘：做得好的、需要留意的、下周的三个动作。</p>
          </div>
        </div>

        <div className="ai-controls">
          <div className="ai-range-select" role="group" aria-label="选择复盘区间">
            {[7, 28, 90].map((days) => (
              <button
                key={days}
                type="button"
                className={aiRange === days ? 'is-active' : ''}
                onClick={() => setAiRange(days)}
                disabled={aiLoading}
              >
                近 {days} 天
              </button>
            ))}
          </div>
          {configured ? (
            aiLoading ? (
              <button type="button" className="btn btn-lime ai-generate" onClick={cancelGenerate}>
                <LoaderCircle size={18} className="spin" />
                正在分析，点此取消
              </button>
            ) : (
              <button type="button" className="btn btn-lime ai-generate" onClick={generate}>
                <Sparkles size={18} />
                生成 {aiRange} 天复盘
              </button>
            )
          ) : (
            <button type="button" className="btn btn-lime ai-generate" onClick={() => navigate('/settings')}>
              <KeyRound size={18} />
              去配置 DeepSeek
            </button>
          )}
        </div>
        <p className="ai-privacy-note">
          {configured
            ? `已配置 ${modelLabel(state.settings.deepseek.model)} · 只会发送最近 ${aiRange} 天的聚合训练数字、体重与力量估算，不含昵称、备注、OpenGym Token 或 API Key。`
            : '只需要你自己的 DeepSeek API Key，密钥只保存在这台设备，不会进入代码仓库。'}
        </p>

        {aiError && (
          <div className="ai-error" role="alert">
            <CircleAlert size={18} />
            <div>
              <strong>这次没有生成成功</strong>
              <p>{aiError}</p>
            </div>
            <button type="button" className="btn btn-dark btn-small" onClick={generate}>重试</button>
          </div>
        )}

        {aiLoading && (
          <div className="ai-loading" aria-live="polite">
            <div className="ai-thinking-bar"><span /></div>
            <p>正在读你的训练节奏，整理成可执行的建议…</p>
            <small>深度推理模型可能需要几十秒，请保持页面打开。</small>
          </div>
        )}

        {selectedReport && !aiLoading && (
          <article className="ai-report">
            <header className="ai-report-head">
              <div>
                <p className="eyebrow">YOUR REVIEW</p>
                <h3>近 {selectedReport.rangeDays} 天复盘</h3>
                <span>{modelLabel(selectedReport.model)} · {timeAgo(selectedReport.createdAt)}</span>
              </div>
              <div className="ai-report-actions">
                <button type="button" className="icon-btn ai-report-btn" onClick={() => copyReport(selectedReport.content)} aria-label="复制复盘" title="复制复盘">
                  <Copy size={16} />
                </button>
                <button type="button" className="icon-btn ai-report-btn" onClick={() => removeReport(selectedReport.id)} aria-label="删除复盘" title="删除复盘">
                  <Trash2 size={16} />
                </button>
              </div>
            </header>
            <div className="ai-report-content">
              <MarkdownLite content={selectedReport.content} />
            </div>
            {reports.length > 1 && (
              <div className="ai-history">
                <span>历史复盘</span>
                <div className="ai-history-list">
                  {reports.map((report) => (
                    <button
                      type="button"
                      key={report.id}
                      className={selectedReport.id === report.id ? 'is-active' : ''}
                      onClick={() => setSelectedReportId(report.id)}
                    >
                      {shortDate(todayISO(new Date(report.createdAt)))} · {report.rangeDays}天
                      {selectedReport.id === report.id && <Check size={13} />}
                    </button>
                  ))}
                </div>
              </div>
            )}
          </article>
        )}

        <p className="ai-disclaimer">
          AI 建议仅供训练参考，不能替代医生或康复师。请结合睡眠、疼痛和恢复状态判断；如有持续不适，先暂停并寻求专业帮助。
        </p>
      </section>

      <WeightSheet open={weightOpen} onClose={() => setWeightOpen(false)} date={weightDate} />
    </div>
  );
}
