import {
  useEffect,
  useState,
  type FormEvent,
} from 'react';
import {
  ArrowLeft,
  Check,
  CircleAlert,
  CloudDownload,
  ExternalLink,
  Eye,
  EyeOff,
  LoaderCircle,
  RefreshCw,
  ShieldCheck,
  Unplug,
} from 'lucide-react';
import { Sheet } from './Sheet';
import { areaStyle } from '../constants';
import { OG_EXERCISES } from '../data/openGymExercises';
import { timeAgo } from '../lib/date';
import {
  applyOpenGymImport,
  areaFromOpenGymBodyPart,
  describeScopes,
  fetchOpenGymSnapshot,
  openGymImportPreview,
  type OpenGymImportOptions,
  type OpenGymSnapshot,
} from '../lib/openGym';
import { useFitness } from '../store';

interface OpenGymSheetProps {
  open: boolean;
  onClose: () => void;
}

type Stage = 'config' | 'connected' | 'preview';

const defaultOptions: OpenGymImportOptions = {
  workouts: true,
  bodyweight: true,
  routines: true,
  cycle: false,
};

export function OpenGymSheet({ open, onClose }: OpenGymSheetProps) {
  const { state, setState, notify } = useFitness();
  const saved = state.settings.openGym;
  const [stage, setStage] = useState<Stage>('config');
  const [baseUrl, setBaseUrl] = useState(saved.baseUrl || 'https://opengym.ch');
  const [token, setToken] = useState('');
  const [showToken, setShowToken] = useState(false);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const [snapshot, setSnapshot] = useState<OpenGymSnapshot | null>(null);
  const [preview, setPreview] = useState<ReturnType<typeof openGymImportPreview> | null>(null);
  const [options, setOptions] = useState<OpenGymImportOptions>(defaultOptions);

  useEffect(() => {
    if (!open) return;
    setBaseUrl(saved.baseUrl || 'https://opengym.ch');
    setToken('');
    setShowToken(false);
    setBusy(false);
    setError('');
    setSnapshot(null);
    setPreview(null);
    setOptions(defaultOptions);
    setStage(saved.token ? 'connected' : 'config');
    // 只在打开弹层时初始化。
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [open]);

  const runFetch = async (usingSaved: boolean) => {
    const url = usingSaved ? saved.baseUrl : baseUrl;
    const accessToken = usingSaved ? saved.token : token;
    setBusy(true);
    setError('');
    try {
      const nextSnapshot = await fetchOpenGymSnapshot(url, accessToken);
      const nextPreview = openGymImportPreview(nextSnapshot, state);
      setSnapshot(nextSnapshot);
      setPreview(nextPreview);
      setOptions({
        workouts: nextPreview.workoutCount > 0,
        bodyweight: nextPreview.weightCount > 0,
        routines: nextPreview.routineCount > 0,
        cycle: false,
      });
      setStage('preview');
    } catch (caught) {
      setError(caught instanceof Error ? caught.message : '连接 OpenGym 失败，请稍后再试。');
    } finally {
      setBusy(false);
    }
  };

  const submitConfig = (event: FormEvent) => {
    event.preventDefault();
    if (!token.trim()) {
      setError('请填写 OpenGym API Token。');
      return;
    }
    void runFetch(false);
  };

  const applyImport = () => {
    if (!snapshot) return;
    const effectiveOptions: OpenGymImportOptions = {
      workouts: options.workouts && (preview?.workoutCount ?? 0) > 0,
      bodyweight: options.bodyweight && (preview?.weightCount ?? 0) > 0,
      routines: options.routines || options.cycle,
      cycle: options.cycle && (preview?.hasCycle ?? false),
    };
    const { state: nextState, receipt } = applyOpenGymImport(state, snapshot, effectiveOptions);
    setState(nextState);
    const parts: string[] = [];
    if (receipt.workouts) parts.push(`${receipt.workouts} 次训练`);
    if (receipt.weighIns) parts.push(`${receipt.weighIns} 条体重`);
    if (receipt.routines) parts.push(`${receipt.routines} 个模板`);
    if (receipt.cycleApplied) parts.push('周期已重排');
    if (receipt.skippedWorkouts) parts.push(`跳过 ${receipt.skippedWorkouts} 次同日重复训练`);
    notify(
      parts.length ? `OpenGym 已同步：${parts.join('、')}` : 'OpenGym 已连接，本机没有新增数据',
      'success',
    );
    onClose();
  };

  const disconnect = () => {
    setState((prev) => ({
      ...prev,
      settings: {
        ...prev.settings,
        openGym: { ...prev.settings.openGym, token: '', userName: undefined, scopes: undefined, lastSyncAt: undefined },
      },
    }));
    notify('已断开 OpenGym，本机已有记录仍然保留');
    onClose();
  };

  const toggleOption = (key: keyof OpenGymImportOptions) => {
    setOptions((prev) => {
      if (key === 'cycle') {
        const next = !prev.cycle;
        return { ...prev, cycle: next, routines: next ? true : prev.routines };
      }
      if (key === 'routines') {
        const next = !prev.routines;
        return { ...prev, routines: next, cycle: next ? prev.cycle : false };
      }
      return { ...prev, [key]: !prev[key] };
    });
  };

  const configured = !!saved.token;
  const anySelected =
    options.workouts || options.bodyweight || options.routines || options.cycle;

  let title = 'OpenGym 数据同步';
  let eyebrow = 'OPEN GYM · READ ONLY';
  if (stage === 'connected') {
    title = 'OpenGym 已连接';
    eyebrow = 'CONNECTED · READ ONLY';
  } else if (stage === 'preview') {
    title = '选择要同步的内容';
    eyebrow = 'PREVIEW · ' + (snapshot?.user.name || '');
  }

  return (
    <Sheet open={open} onClose={onClose} title={title} eyebrow={eyebrow} size="tall">
      {stage === 'config' && (
        <form className="form-stack og-config" onSubmit={submitConfig}>
          <div className="og-intro">
            <span className="og-logo"><CloudDownload size={23} /></span>
            <div>
              <h3>把 OpenGym 的训练带过来</h3>
              <p>只读同步训练记录、体重、模板和周期，不会修改或删除你 OpenGym 里的任何数据。</p>
            </div>
          </div>
          <ol className="og-steps">
            <li>打开 OpenGym → <strong>设置 → 集成 → API tokens</strong>，新建一个 Token。</li>
            <li>权限只勾选 <strong>Workouts / Plans &amp; routines / Body weight</strong> 的 <strong>See（只读）</strong> 即可，不需要 Change。</li>
            <li>把 Token 粘贴到下面。Token 只保存在当前设备的浏览器里。</li>
          </ol>
          <div className="field">
            <label htmlFor="og-url">OpenGym 地址</label>
            <input
              id="og-url"
              className="input"
              type="url"
              inputMode="url"
              autoCapitalize="none"
              autoCorrect="off"
              spellCheck={false}
              placeholder="https://opengym.ch"
              value={baseUrl}
              onChange={(event) => {
                setBaseUrl(event.target.value);
                setError('');
              }}
            />
            <p className="field-hint">使用官方托管就填 https://opengym.ch；自托管填你自己的 HTTPS 域名。</p>
          </div>
          <div className="field">
            <label htmlFor="og-token">API Token</label>
            <div className="input-action-wrap">
              <input
                id="og-token"
                className="input input-with-action"
                type={showToken ? 'text' : 'password'}
                placeholder="粘贴 ogt_… 开头的 Token"
                autoComplete="off"
                autoCapitalize="none"
                autoCorrect="off"
                spellCheck={false}
                value={token}
                onChange={(event) => {
                  setToken(event.target.value);
                  setError('');
                }}
              />
              <button
                type="button"
                className="input-action"
                onClick={() => setShowToken((value) => !value)}
                aria-label={showToken ? '隐藏 Token' : '显示 Token'}
              >
                {showToken ? <EyeOff size={17} /> : <Eye size={17} />}
              </button>
            </div>
            <p className="field-hint">需要较新的 OpenGym 版本（按 1.4.6 的 Token API 适配）。它只读不了照片、Coach 对话或进行中的训练。</p>
          </div>
          {error && <div className="form-error-box" role="alert"><CircleAlert size={17} /><span>{error}</span></div>}
          <button type="submit" className="btn btn-primary btn-block" disabled={busy}>
            {busy ? <LoaderCircle size={18} className="spin" /> : <ShieldCheck size={18} />}
            {busy ? '正在连接 OpenGym…' : '连接并预览可同步内容'}
          </button>
          <p className="form-hint">
            若连接失败：确认 OpenGym 地址支持 HTTPS、Token 未过期，并且权限里有 Workouts、Plans、Body weight。同步只在你点击时进行，不会后台定时上传。
          </p>
        </form>
      )}

      {stage === 'connected' && (
        <div className="form-stack">
          <div className="og-status-card">
            <span className="og-status-dot" />
            <div>
              <p className="eyebrow">OPEN GYM ACCOUNT</p>
              <h3>{saved.userName || 'OpenGym 用户'}</h3>
              <p>{saved.baseUrl}</p>
              <small>
                {saved.lastSyncAt ? `上次同步：${timeAgo(saved.lastSyncAt)}` : '还没有同步过数据'}
              </small>
            </div>
            <span className="readonly-pill">只读</span>
          </div>
          {saved.scopes && Object.keys(saved.scopes).length > 0 && (
            <div className="og-scope-row">
              <span>Token 权限</span>
              <strong>{describeScopes(saved.scopes)}</strong>
            </div>
          )}
          <div className="og-sync-note">
            <RefreshCw size={17} />
            <p>
              点击“立即同步”会先从 OpenGym 读取最新数据，让你确认要写入哪些内容。已同步过的 OpenGym 记录会更新，同一天已有本机记录时不会重复叠加。
            </p>
          </div>
          {error && <div className="form-error-box" role="alert"><CircleAlert size={17} /><span>{error}</span></div>}
          <button
            type="button"
            className="btn btn-primary btn-block"
            onClick={() => void runFetch(true)}
            disabled={busy}
          >
            {busy ? <LoaderCircle size={18} className="spin" /> : <RefreshCw size={18} />}
            {busy ? '正在读取 OpenGym…' : '立即同步'}
          </button>
          <div className="og-connected-actions">
            <button type="button" className="text-btn text-btn-muted" onClick={() => { setStage('config'); setToken(''); setError(''); }}>
              更换账号或服务器
            </button>
            <button type="button" className="text-btn btn-icon-danger" onClick={disconnect}>
              <Unplug size={15} />
              断开连接
            </button>
          </div>
          <p className="form-hint">断开后本机已导入的训练、体重与模板都不会被删除。重新连接时再输入 Token。</p>
        </div>
      )}

      {stage === 'preview' && snapshot && preview && (
        <div className="form-stack">
          <div className="og-preview-user">
            <button type="button" className="icon-btn icon-btn-small" onClick={() => setStage(configured ? 'connected' : 'config')} aria-label="返回">
              <ArrowLeft size={17} />
            </button>
            <div>
              <strong>{snapshot.user.name}</strong>
              <span>{snapshot.baseUrl} · 读取于刚刚</span>
            </div>
            <span className="readonly-pill">只读</span>
          </div>

          {!preview.hasState ? (
            <div className="og-empty card">
              <p className="eyebrow">NO DATA YET</p>
              <h3>这个账号还没有同步过数据</h3>
              <p>先打开 OpenGym 完成一次同步，再回来点“立即同步”。你也可以先保存连接，稍后再同步。</p>
            </div>
          ) : (
            <>
              <div className="og-count-grid">
                <div><strong>{preview.workoutCount}</strong><span>训练记录</span></div>
                <div><strong>{preview.weightCount}</strong><span>体重记录</span></div>
                <div><strong>{preview.routineCount}</strong><span>训练模板</span></div>
              </div>
              {preview.unit === 'lb' && (
                <p className="og-unit-note">OpenGym 账号使用磅（lb），导入时会自动换算成 kg。</p>
              )}
              <div className="og-options">
                <label className={`check-option ${preview.workoutCount === 0 ? 'is-disabled' : ''}`}>
                  <input type="checkbox" checked={options.workouts} disabled={preview.workoutCount === 0} onChange={() => toggleOption('workouts')} />
                  <span className="fake-check"><Check size={14} /></span>
                  <span><strong>训练记录</strong><small>{preview.workoutCount} 条已完成的 OpenGym 训练，写入历史记录</small></span>
                </label>
                <label className={`check-option ${preview.weightCount === 0 ? 'is-disabled' : ''}`}>
                  <input type="checkbox" checked={options.bodyweight} disabled={preview.weightCount === 0} onChange={() => toggleOption('bodyweight')} />
                  <span className="fake-check"><Check size={14} /></span>
                  <span><strong>体重记录</strong><small>{preview.weightCount} 条，本机日期不重复的可新增 {preview.newWeightCount} 条</small></span>
                </label>
                <label className={`check-option ${preview.routineCount === 0 ? 'is-disabled' : ''}`}>
                  <input type="checkbox" checked={options.routines} disabled={preview.routineCount === 0} onChange={() => toggleOption('routines')} />
                  <span className="fake-check"><Check size={14} /></span>
                  <span><strong>训练模板</strong><small>{preview.routineCount} 个模板，只会新增，不覆盖本机已有模板</small></span>
                </label>
                <label className={`check-option ${!preview.hasCycle ? 'is-disabled' : ''}`}>
                  <input type="checkbox" checked={options.cycle} disabled={!preview.hasCycle} onChange={() => toggleOption('cycle')} />
                  <span className="fake-check"><Check size={14} /></span>
                  <span>
                    <strong>使用 OpenGym 的周期</strong>
                    <small>
                      {preview.hasCycle
                        ? '会从今天起按 OpenGym 的顺序重排，本机现有周期及今天起的请假/换课会被替换；历史记录保留。'
                        : '没有检测到 rotation.sequence 或 queue，可继续使用本机周期。'}
                    </small>
                  </span>
                </label>
              </div>
              {preview.hasCycle && options.cycle && (
                <div className="og-cycle-preview">
                  <span>将使用的周期</span>
                  <div>
                    {preview.cycle.map((item) => {
                      if (!item.routineId) {
                        return (
                          <span key={item.id} className="cycle-step is-rest">休</span>
                        );
                      }
                      const raw = snapshot.state?.routines?.find((routine) => `og:${routine.id}` === item.routineId);
                      const firstId = raw?.ex?.[0]?.id ? String(raw.ex[0].id) : '';
                      const custom = snapshot.state?.customEx?.find((exercise) => String(exercise.id) === firstId);
                      const firstArea = areaFromOpenGymBodyPart(custom?.bp ?? OG_EXERCISES[firstId]?.[1]);
                      const firstStyle = areaStyle(firstArea);
                      const label = raw?.name?.replace(/^OpenGym\s*/i, '').trim().slice(0, 4) || firstStyle.label;
                      return (
                        <span key={item.id} className="cycle-step" style={{ background: firstStyle.soft, color: firstStyle.ink }}>
                          {label}
                        </span>
                      );
                    })}
                  </div>
                </div>
              )}
              <button type="button" className="btn btn-primary btn-block" onClick={applyImport}>
                <CloudDownload size={18} />
                {anySelected ? '写入本机' : '只保存连接'}
              </button>
              <p className="form-hint">
                点“写入本机”后，训练、体重与模板才会真正保存到本机。以后想更新，再点“立即同步”即可；不会写回 OpenGym。
              </p>
            </>
          )}
          {!preview.hasState && (
            <button type="button" className="btn btn-primary btn-block" onClick={applyImport}>
              <CloudDownload size={18} />
              保存连接，稍后再同步
            </button>
          )}
        </div>
      )}
    </Sheet>
  );
}
