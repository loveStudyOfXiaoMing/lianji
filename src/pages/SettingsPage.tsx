import {
  useRef,
  useState,
  type ChangeEvent,
} from 'react';
import {
  BookOpen,
  CalendarDays,
  ChevronRight,
  CloudDownload,
  Download,
  Dumbbell,
  FileJson,
  KeyRound,
  Plus,
  RotateCcw,
  ShieldCheck,
  Smartphone,
  Sparkles,
  Timer,
  Trash2,
  Upload,
  UserRound,
} from 'lucide-react';
import { APP_VERSION, areaStyle, DEEPSEEK_MODELS } from '../constants';
import { clearLocalState, createInitialState } from '../lib/seed';
import { backupText, parseBackup } from '../lib/storage';
import { doneSetCount, hasDoneSets, isSessionComplete } from '../lib/session';
import {
  shortDate,
  timeAgo,
  todayISO,
} from '../lib/date';
import { useFitness } from '../store';
import type { AppState } from '../types';
import { ConfirmSheet, Sheet } from '../components/Sheet';
import { CycleEditorSheet } from '../components/CycleEditorSheet';
import { DeepSeekSheet } from '../components/DeepSeekSheet';
import { OpenGymSheet } from '../components/OpenGymSheet';
import { ProfileSheet } from '../components/ProfileSheet';

interface SettingsPageProps {
  today: string;
  navigate: (path: string) => void;
}

function isRunningStandalone(): boolean {
  try {
    return (
      window.matchMedia('(display-mode: standalone)').matches ||
      (window.navigator as Navigator & { standalone?: boolean }).standalone === true
    );
  } catch {
    return false;
  }
}

export function SettingsPage({ today, navigate }: SettingsPageProps) {
  const { state, setState, notify } = useFitness();
  const [profileOpen, setProfileOpen] = useState(false);
  const [cycleOpen, setCycleOpen] = useState(false);
  const [routineListOpen, setRoutineListOpen] = useState(false);
  const [openGymOpen, setOpenGymOpen] = useState(false);
  const [deepSeekOpen, setDeepSeekOpen] = useState(false);
  const [clearOpen, setClearOpen] = useState(false);
  const [pendingImport, setPendingImport] = useState<AppState | null>(null);
  const [importError, setImportError] = useState('');
  const fileInputRef = useRef<HTMLInputElement>(null);

  const totalTrainingDays = new Set(
    state.sessions.filter(hasDoneSets).map((session) => session.date),
  ).size;
  const totalSets = state.sessions.reduce((sum, session) => sum + doneSetCount(session), 0);
  const totalCompleted = state.sessions.filter(isSessionComplete).length;
  const initial = (state.settings.name.trim() || '练').slice(0, 1);
  const openGymConnected = !!state.settings.openGym.token;
  const deepSeekConfigured = !!state.settings.deepseek.apiKey.trim();
  const deepSeekModelLabel =
    DEEPSEEK_MODELS.find((entry) => entry.id === state.settings.deepseek.model)?.name.split(' · ')[0] ??
    state.settings.deepseek.model;
  const cycleText = state.schedule.cycle
    .map((item) => {
      if (!item.routineId) return '休';
      const routine = state.routines.find((entry) => entry.id === item.routineId);
      return routine ? areaStyle(routine.area).label : '休';
    })
    .join(' → ');
  const standalone = isRunningStandalone();

  const exportBackup = () => {
    const blob = new Blob([backupText(state)], { type: 'application/json;charset=utf-8' });
    const url = URL.createObjectURL(blob);
    const anchor = document.createElement('a');
    anchor.href = url;
    anchor.download = `lianji-backup-${today}.json`;
    document.body.appendChild(anchor);
    anchor.click();
    anchor.remove();
    window.setTimeout(() => URL.revokeObjectURL(url), 1000);
    notify('备份已导出，记得存到 iCloud 或文件 App', 'success');
  };

  const chooseImportFile = () => {
    setImportError('');
    fileInputRef.current?.click();
  };

  const handleImportFile = async (event: ChangeEvent<HTMLInputElement>) => {
    const file = event.target.files?.[0];
    event.target.value = '';
    if (!file) return;
    if (file.size > 8 * 1024 * 1024) {
      setImportError('备份文件太大了（超过 8 MB），请确认选对了文件。');
      notify('备份文件太大，未导入', 'warn');
      return;
    }
    try {
      const text = await file.text();
      const imported = parseBackup(text);
      if (!imported) throw new Error('invalid backup');
      setPendingImport(imported);
      setImportError('');
    } catch {
      setImportError('无法读取这个备份文件。请确认它是练迹导出的 JSON 备份。');
      notify('备份文件无法读取，未做任何修改', 'warn');
    }
  };

  const confirmImport = () => {
    if (!pendingImport) return;
    setState({ ...pendingImport, onboarded: true });
    notify('备份已恢复，欢迎回来', 'success');
    setPendingImport(null);
  };

  const resetEverything = () => {
    clearLocalState();
    setState(createInitialState());
    setClearOpen(false);
    notify('本机数据已清空');
  };

  return (
    <div className="page settings-page">
      <header className="page-intro">
        <p className="eyebrow">SETTINGS · 你的节奏</p>
        <h1>把练迹，调成你的样子。</h1>
        <p className="page-sub">数据默认只留在这台设备。没有账号，没有追踪。</p>
      </header>

      <div className="settings-grid">
        <div className="settings-col">
          <section className="profile-card">
            <span className="profile-ghost" aria-hidden="true">ME</span>
            <div className="profile-top">
              <div className="profile-avatar">{initial}</div>
              <div className="profile-copy">
                <p className="eyebrow">MY RHYTHM</p>
                <h2>{state.settings.name.trim() || '训练者'}</h2>
                <p>从 {shortDate(state.schedule.anchor)} 开始，按自己的节奏记录。</p>
              </div>
              <button type="button" className="profile-edit" onClick={() => setProfileOpen(true)}>
                <UserRound size={16} />
                编辑
              </button>
            </div>
            <div className="profile-stats">
              <div><strong>{totalTrainingDays}</strong><span>训练日</span></div>
              <div><strong>{totalCompleted}</strong><span>完整训练</span></div>
              <div><strong>{totalSets}</strong><span>完成组数</span></div>
            </div>
          </section>

          <section className="card settings-block">
            <div className="section-heading">
              <div>
                <p className="eyebrow">TRAINING SYSTEM</p>
                <h2>训练设置</h2>
              </div>
            </div>
            <div className="settings-list">
              <button type="button" className="settings-row" onClick={() => setCycleOpen(true)}>
                <span className="settings-row-icon"><CalendarDays size={20} /></span>
                <span className="settings-row-copy">
                  <strong>周期安排</strong>
                  <small>{cycleText} · {state.schedule.cycle.length} 天一轮</small>
                </span>
                <ChevronRight size={18} />
              </button>
              <button type="button" className="settings-row" onClick={() => setRoutineListOpen(true)}>
                <span className="settings-row-icon"><Dumbbell size={20} /></span>
                <span className="settings-row-copy">
                  <strong>训练模板</strong>
                  <small>{state.routines.length} 个模板 · {state.routines.reduce((sum, routine) => sum + routine.exercises.length, 0)} 个动作</small>
                </span>
                <ChevronRight size={18} />
              </button>
              <button type="button" className="settings-row" onClick={() => setProfileOpen(true)}>
                <span className="settings-row-icon"><Timer size={20} /></span>
                <span className="settings-row-copy">
                  <strong>默认组间休息</strong>
                  <small>没有单独设置的动作会使用这个时间</small>
                </span>
                <span className="settings-row-value">{state.settings.restSec} 秒</span>
                <ChevronRight size={18} />
              </button>
            </div>
          </section>

          <section className="card settings-block">
            <div className="section-heading">
              <div>
                <p className="eyebrow">CONNECTIONS</p>
                <h2>连接与智能</h2>
              </div>
            </div>
            <div className="integration-grid">
              <button type="button" className="integration-card" onClick={() => setOpenGymOpen(true)}>
                <span className="integration-logo og-logo-soft"><CloudDownload size={23} /></span>
                <span className="integration-copy">
                  <span className="integration-title-row">
                    <strong>OpenGym</strong>
                    <i className={`status-dot ${openGymConnected ? 'is-on' : ''}`} />
                  </span>
                  <small>
                    {openGymConnected
                      ? `${state.settings.openGym.userName || '已连接'} · ${state.settings.openGym.lastSyncAt ? timeAgo(state.settings.openGym.lastSyncAt) + '同步' : '尚未同步'}`
                      : '只读同步训练、体重、模板与周期'}
                  </small>
                  <span className="integration-tag">只读 · 不写回</span>
                </span>
                <ChevronRight size={18} />
              </button>
              <button type="button" className="integration-card" onClick={() => setDeepSeekOpen(true)}>
                <span className="integration-logo ds-logo-soft"><Sparkles size={23} /></span>
                <span className="integration-copy">
                  <span className="integration-title-row">
                    <strong>DeepSeek</strong>
                    <i className={`status-dot ${deepSeekConfigured ? 'is-on' : ''}`} />
                  </span>
                  <small>
                    {deepSeekConfigured
                      ? `已配置 · ${deepSeekModelLabel}`
                      : '按需生成训练复盘与下周建议'}
                  </small>
                  <span className="integration-tag">BYOK · 密钥仅存本机</span>
                </span>
                <ChevronRight size={18} />
              </button>
            </div>
          </section>
        </div>

        <div className="settings-col">
          <section className="card settings-block">
            <div className="section-heading">
              <div>
                <p className="eyebrow">YOUR DATA</p>
                <h2>数据与隐私</h2>
              </div>
              <span className="local-priority"><ShieldCheck size={15} />本地优先</span>
            </div>
            <p className="settings-note">
              训练、模板、周期、体重和 AI 复盘默认只保存在当前浏览器。清除 Safari 网站数据或换设备时会丢失，所以请偶尔导出一份备份。
            </p>
            <div className="data-actions">
              <button type="button" className="data-action-btn" onClick={exportBackup}>
                <span><Download size={19} /></span>
                <div><strong>导出备份</strong><small>下载一份完整 JSON 文件</small></div>
              </button>
              <button type="button" className="data-action-btn" onClick={chooseImportFile}>
                <span><Upload size={19} /></span>
                <div><strong>导入备份</strong><small>用之前导出的文件恢复</small></div>
              </button>
            </div>
            <input
              ref={fileInputRef}
              type="file"
              accept=".json,application/json"
              className="sr-only"
              onChange={(event) => void handleImportFile(event)}
              tabIndex={-1}
            />
            {importError && <div className="form-error-box" role="alert">{importError}</div>}
            <div className="data-privacy-points">
              <span><ShieldCheck size={15} />无账号、无统计脚本、无广告</span>
              <span><ShieldCheck size={15} />OpenGym 只读 Token 与 DeepSeek Key 只存在这台设备</span>
              <span><ShieldCheck size={15} />DeepSeek 只接收聚合训练摘要，不在后台自动调用</span>
            </div>
            <button type="button" className="danger-text-btn" onClick={() => setClearOpen(true)}>
              <Trash2 size={16} />
              清空这台设备上的所有数据
            </button>
          </section>

          <section className="install-card">
            <div className="install-card-copy">
              <span className="install-icon"><Smartphone size={23} /></span>
              <div>
                <p className="eyebrow">INSTALL ON IPHONE</p>
                <h2>{standalone ? '已经在主屏幕里运行' : '把它放到 iPhone 主屏幕'}</h2>
                <p>
                  {standalone
                    ? '现在就是全屏 App 体验，断网也能打开使用。'
                    : '用 Safari 打开本页，点底部「分享」→「添加到主屏幕」→「添加」。之后像 App 一样全屏打开，离线也能记录。'}
                </p>
              </div>
            </div>
            {!standalone && (
              <div className="install-steps">
                <span><i>1</i>Safari 底部「分享」</span>
                <ChevronRight size={14} />
                <span><i>2</i>「添加到主屏幕」</span>
                <ChevronRight size={14} />
                <span><i>3</i>点「添加」</span>
              </div>
            )}
          </section>

          <section className="card settings-block quick-help-card">
            <div className="section-heading">
              <div>
                <p className="eyebrow">GOOD TO KNOW</p>
                <h2>几个小细节</h2>
              </div>
              <BookOpen size={19} className="heading-icon" />
            </div>
            <ul className="help-list">
              <li><strong>请假不会“吃掉”训练：</strong>请假当天不消耗周期位置，后面的训练和休息日整体顺延一天；取消请假自动恢复。</li>
              <li><strong>换模板只改一天：</strong>周期保持不变，适合今天器械被占或状态想换个练法。</li>
              <li><strong>勾选即保存：</strong>每改一次重量、次数或完成状态都会自动保存到本机；全组完成时会记录完成时间。</li>
              <li><strong>组间计时：</strong>完成一组后自动开始休息计时；锁屏回来会按真实时间继续，不会把休息“暂停”。</li>
              <li><strong>OpenGym 是只读镜像：</strong>同步时不会向 OpenGym 写数据；同一天已有本机训练时会跳过重复的 OpenGym 记录。</li>
            </ul>
          </section>

          <footer className="settings-footer">
            <span>练迹 · LIANJI · v{APP_VERSION}</span>
            <span>把每一次发力，都算数。</span>
          </footer>
        </div>
      </div>

      <ProfileSheet open={profileOpen} onClose={() => setProfileOpen(false)} />
      <CycleEditorSheet open={cycleOpen} onClose={() => setCycleOpen(false)} today={today} />
      <OpenGymSheet open={openGymOpen} onClose={() => setOpenGymOpen(false)} />
      <DeepSeekSheet open={deepSeekOpen} onClose={() => setDeepSeekOpen(false)} />

      <Sheet
        open={routineListOpen}
        onClose={() => setRoutineListOpen(false)}
        eyebrow="ROUTINE TEMPLATES"
        title="训练模板"
        size="tall"
      >
        <p className="sheet-lead">模板只规定动作、组数和目标；每一天实际练的重量与次数会单独保存，不会互相覆盖。</p>
        {state.routines.length === 0 ? (
          <div className="empty-panel small-empty card">
            <p>还没有模板。新建一个，再把动作放进去。</p>
          </div>
        ) : (
          <div className="routine-template-list">
            {state.routines.map((routine) => {
              const routineStyle = areaStyle(routine.area);
              const sets = routine.exercises.reduce((sum, exercise) => sum + exercise.targetSets, 0);
              return (
                <button
                  type="button"
                  className="routine-template-row"
                  key={routine.id}
                  onClick={() => {
                    setRoutineListOpen(false);
                    navigate(`/settings/routines/${encodeURIComponent(routine.id)}`);
                  }}
                >
                  <span className="routine-template-mark" style={{ background: routineStyle.soft, color: routineStyle.ink }}>
                    {routineStyle.short}
                  </span>
                  <span className="routine-template-copy">
                    <strong>{routine.name}</strong>
                    <small>{routine.exercises.length} 个动作 · {sets} 组 · {routineStyle.full}</small>
                  </span>
                  <span className="routine-template-edit">编辑 <ChevronRight size={15} /></span>
                </button>
              );
            })}
          </div>
        )}
        <button
          type="button"
          className="btn btn-primary btn-block routine-add-btn"
          onClick={() => {
            setRoutineListOpen(false);
            navigate('/settings/routines/new');
          }}
        >
          <Plus size={18} />
          新建训练模板
        </button>
      </Sheet>

      <ConfirmSheet
        open={pendingImport !== null}
        onClose={() => setPendingImport(null)}
        eyebrow="RESTORE BACKUP"
        title="用这份备份替换本机数据？"
        confirmLabel="恢复这份备份"
        onConfirm={confirmImport}
      >
        {pendingImport && (
          <>
            <p>恢复后，当前设备上的数据会被这份备份替换。建议先导出一份当前数据的备份。</p>
            <div className="confirm-summary">
              <span><strong>{pendingImport.sessions.length}</strong> 条训练</span>
              <span><strong>{pendingImport.weighIns.length}</strong> 条体重</span>
              <span><strong>{pendingImport.routines.length}</strong> 个模板</span>
              <span><strong>{pendingImport.aiReports.length}</strong> 份复盘</span>
            </div>
            <p className="confirm-note">包含连接配置和本机保存的 API Key / Token（若备份里有）。请妥善保管备份文件。</p>
          </>
        )}
      </ConfirmSheet>

      <ConfirmSheet
        open={clearOpen}
        onClose={() => setClearOpen(false)}
        eyebrow="DANGER ZONE"
        title="清空这台设备上的全部数据？"
        confirmLabel="确认清空所有数据"
        danger
        onConfirm={resetEverything}
      >
        <p>训练记录、体重、模板、周期、OpenGym Token 和 DeepSeek API Key 都会被清除，且无法找回。</p>
        <p className="confirm-note">如果还想保留它们，请先关闭这个窗口并导出备份。</p>
      </ConfirmSheet>
    </div>
  );
}
