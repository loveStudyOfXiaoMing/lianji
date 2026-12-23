import {
  useEffect,
  useMemo,
  useRef,
  useState,
} from 'react';
import {
  ArrowRight,
  Check,
  CircleAlert,
  Copy,
  KeyRound,
  LoaderCircle,
  Plus,
  Sparkles,
  Trash2,
} from 'lucide-react';
import { DEEPSEEK_MODELS } from '../constants';
import { addAiReport, deleteAiReport } from '../lib/actions';
import { addDays, dateWithWeekday, shortDate, timeAgo, todayISO } from '../lib/date';
import { requestTrainingReview } from '../lib/deepseek';
import {
  latestWeighIn,
  weeklyBuckets,
  sortedWeighIns,
  weightGoalText,
  weightRangeStats,
  weightSeries,
} from '../lib/stats';
import { useFitness } from '../store';
import { WeightChart, WeightDelta } from '../components/Charts';
import { MarkdownLite } from '../components/MarkdownLite';
import { DeepSeekSheet } from '../components/DeepSeekSheet';
import { doneSetCount, hasDoneSets, sessionVolumeLabel } from '../lib/session';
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
  const [tab, setTab] = useState<'训练' | '体重' | '复盘'>('训练');
  const [configOpen, setConfigOpen] = useState(false);
  const weeks = weeklyBuckets(state.sessions, today, 6);
  const maxSets = Math.max(1, ...weeks.map(week => week.sets));
  const [weekIndex, setWeekIndex] = useState(weeks.length - 1);
  const currentWeek = weeks[weekIndex];
  const chartMax = Math.max(4, Math.ceil(maxSets / 4) * 4);
  const showingThisWeek = weekIndex === weeks.length - 1;
  const recent = state.sessions.filter(session => hasDoneSets(session) && (showingThisWeek ||
    (session.date >= currentWeek.weekStart && session.date < addDays(currentWeek.weekStart, 7))))
    .sort((a, b) => b.date.localeCompare(a.date) || b.updatedAt - a.updatedAt).slice(0, 5);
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
      <h1 className="sr-only">趋势</h1>
      <div className="segmented trend-switch" role="group" aria-label="趋势类型">
        {(['训练', '体重', '复盘'] as const).map(name => (
          <button type="button" key={name} aria-pressed={tab === name}
            className={tab === name ? 'is-active' : ''} onClick={() => setTab(name)}>
            {name}
          </button>
        ))}
      </div>
      {tab === '训练' && (
        <div className="training-trends">
          <section className="week-graph">
            <div className="week-value" aria-live="polite">
              <h2>{showingThisWeek ? '本周完成' : '当周完成'} <span>{shortDate(currentWeek.weekStart)} – {shortDate(addDays(currentWeek.weekStart, 6))}</span></h2>
              <div className="week-score">{currentWeek.sets}<small>组</small></div>
              <p>训练 {currentWeek.trainedDays} 天　总容量 {sessionVolumeLabel(currentWeek.volume)}</p>
            </div>
            <div className="week-plot">
              <div className="plot-lines" aria-hidden="true">
                {[4,3,2,1,0].map(i => <span key={i}>{i * chartMax / 4}</span>)}
              </div>
              <ol className="week-columns" aria-label="近六周完成组数">
                {weeks.map((week, i) => (
                  <li key={week.weekStart}>
                    <button type="button" onClick={() => setWeekIndex(i)} aria-pressed={weekIndex === i}
                      aria-label={`${shortDate(week.weekStart)}起，完成 ${week.sets} 组`}>
                      <i style={{ height: `${100 * week.sets / chartMax}%` }} />
                      <span>{i === weeks.length - 1 ? '本周' : week.label}</span>
                    </button>
                  </li>
                ))}
              </ol>
            </div>
          </section>
          <section className="recent-training">
            <h2>{showingThisWeek ? '最近训练' : '当周训练'}</h2>
            {recent.length === 0 ? (
              <div className="recent-empty">
                <p>{showingThisWeek ? '完成第一组后，就能在这里回看重量和次数。' : '这周没有训练记录。'}</p>
                {showingThisWeek ? (
                  <button type="button" className="text-btn" onClick={() => navigate('/today')}>回到今天 <ArrowRight size={15} /></button>
                ) : (
                  <button type="button" className="text-btn" onClick={() => setWeekIndex(weeks.length - 1)}>回到本周</button>
                )}
              </div>
            ) : recent.map(session => (
              <button key={session.id} type="button" onClick={() => navigate(`/trends/day/${session.date}`)}>
                <span><small>{dateWithWeekday(session.date)}</small>{session.name}</span>
                <span>{doneSetCount(session)} 组</span><ArrowRight size={16} />
              </button>
            ))}
          </section>
        </div>
      )}

      {tab === '体重' && <section className="weight-panel">
        <div className="section-heading weight-head">
          <h2 className="sr-only">体重趋势</h2>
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
              <p className="eyebrow">最近体重</p>
              {latest ? (
                <>
                  <strong>{latest.weight}<small> kg</small></strong>
                  <p>{shortDate(latest.date)} · 本机记录</p>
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
                <p className="eyebrow">最近记录</p>
                {recentWeights.map((entry) => (
                  <button
                    type="button"
                    className="weight-recent-row"
                    key={entry.id}
                    onClick={() => openWeight(entry.date)}
                  >
                    <span>{shortDate(entry.date)}</span>
                    <strong>{entry.weight} kg</strong>
                    <ArrowRight size={14} />
                  </button>
                ))}
              </div>
            )}
          </div>
        </div>
      </section>}

      {tab === '复盘' && <section className="ai-coach-card" id="ai-review">

        <div className="ai-coach-head">

          <div>
            <p className="eyebrow">DeepSeek</p>
            <h2>训练复盘</h2>
            <p>根据训练摘要，回顾近期表现并生成下周建议。</p>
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
            <button type="button" className="btn btn-lime ai-generate" onClick={() => setConfigOpen(true)}>
              <KeyRound size={18} />
              去配置 DeepSeek
            </button>
          )}
        </div>
        <p className="ai-privacy-note">
          {configured
            ? `已配置 ${modelLabel(state.settings.deepseek.model)} · 只会发送最近 ${aiRange} 天的聚合训练数字与体重变化，不含昵称、备注或 API Key。`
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
      </section>}

      <DeepSeekSheet open={configOpen} onClose={() => setConfigOpen(false)} />
      <WeightSheet open={weightOpen} onClose={() => setWeightOpen(false)} date={weightDate} />
    </div>
  );
}
