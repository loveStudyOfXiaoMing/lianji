import {
  useRef,
  useState,
  type ChangeEvent,
} from 'react';
import {
  BookOpen,
  CalendarDays,
  ChevronRight,
  Download,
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
  todayISO,
} from '../lib/date';
import { useFitness } from '../store';
import type { AppState } from '../types';
import { ConfirmSheet } from '../components/Sheet';
import { DeepSeekSheet } from '../components/DeepSeekSheet';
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
    setState(pendingImport);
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
        <h1>设置</h1>
      </header>

      <div className="settings-grid">
        <div className="settings-col">
          <section className="profile-card">
            <div className="profile-top">
              <div className="profile-avatar">{initial}</div>
              <div className="profile-copy">
                <h2>{state.settings.name.trim() || '训练者'}</h2>
                <p>{shortDate(state.schedule.anchor)} 开始训练</p>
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
                <h2>训练设置</h2>
              </div>
            </div>
            <div className="settings-list">
              <button type="button" className="settings-row" onClick={() => navigate('/settings/plan')}>
                <span className="settings-row-icon"><CalendarDays size={20} /></span>
                <span className="settings-row-copy">
                  <strong>训练计划</strong>
                  <small>{cycleText} · {state.schedule.cycle.length} 天一轮</small>
                </span>
                <ChevronRight size={18} />
              </button>
              <button type="button" className="settings-row" onClick={() => setProfileOpen(true)}>
                <span className="settings-row-icon"><Timer size={20} /></span>
                <span className="settings-row-copy">
                  <strong>默认组间休息</strong>
                  <small>用于未单独设置的动作</small>
                </span>
                <span className="settings-row-value">{state.settings.restSec} 秒</span>
                <ChevronRight size={18} />
              </button>
            </div>
          </section>

          <section className="card settings-block">
            <div className="section-heading">
              <div>
                <h2>智能辅助</h2>
              </div>
            </div>
            <div className="integration-grid">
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
                      : '按需生成复盘，或推荐模板动作'}
                  </small>
                  <span className="integration-tag">{deepSeekConfigured ? '已配置 · 密钥仅存本机' : '未配置'}</span>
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
                <h2>数据与隐私</h2>
              </div>
              <span className="local-priority"><ShieldCheck size={15} />本地优先</span>
            </div>
            <p className="settings-note">
              训练、模板、体重和复盘仅保存在当前浏览器。换设备或清理浏览器数据前，请先导出备份。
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
              <span><ShieldCheck size={15} />DeepSeek API Key 只存在这台设备</span>
              <span><ShieldCheck size={15} />DeepSeek 只接收聚合训练摘要或你主动提交的推荐要求，不在后台自动调用</span>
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
                <h2>使用说明</h2>
              </div>
              <BookOpen size={19} className="heading-icon" />
            </div>
            <ul className="help-list">
              <li><strong>请假不会“吃掉”训练：</strong>请假当天不消耗周期位置，后面的训练和休息日整体顺延一天；取消请假自动恢复。</li>
              <li><strong>换模板只改一天：</strong>周期保持不变，适合今天器械被占或状态想换个练法。</li>
              <li><strong>勾选即保存：</strong>每改一次重量、次数或完成状态都会自动保存到本机；全组完成时会记录完成时间。</li>
              <li><strong>练后记录：</strong>点「结束本组」开始休息，核对实际重量和次数后点「确认记录」，本组才计入统计。</li>
              <li><strong>动作怎么练：</strong>训练时点「怎么练」，可查看这个动作的中文步骤、器械和目标肌群。</li>
            </ul>
          </section>

          <footer className="settings-footer">
            <span>练迹 · LIANJI · v{APP_VERSION}</span>
          </footer>
        </div>
      </div>

      <ProfileSheet open={profileOpen} onClose={() => setProfileOpen(false)} />
      <DeepSeekSheet open={deepSeekOpen} onClose={() => setDeepSeekOpen(false)} />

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
            <p className="confirm-note">备份不包含 DeepSeek API Key；恢复后需要重新填写。</p>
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
        <p>训练记录、体重、模板、周期和 DeepSeek API Key 都会被清除，且无法找回。</p>
        <p className="confirm-note">如果还想保留它们，请先关闭这个窗口并导出备份。</p>
      </ConfirmSheet>
    </div>
  );
}
