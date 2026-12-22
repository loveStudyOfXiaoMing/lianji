import {
  useEffect,
  useState,
  type FormEvent,
} from 'react';
import {
  Check,
  CircleAlert,
  ExternalLink,
  Eye,
  EyeOff,
  KeyRound,
  LoaderCircle,
  PlugZap,
  ShieldCheck,
  Trash2,
} from 'lucide-react';
import { Sheet } from './Sheet';
import { DEEPSEEK_BASE_URL, DEEPSEEK_MODELS } from '../constants';
import { testDeepSeekConnection } from '../lib/deepseek';
import { useFitness } from '../store';

interface DeepSeekSheetProps {
  open: boolean;
  onClose: () => void;
}

export function DeepSeekSheet({ open, onClose }: DeepSeekSheetProps) {
  const { state, setState, notify } = useFitness();
  const saved = state.settings.deepseek;
  const [apiKey, setApiKey] = useState('');
  const [showKey, setShowKey] = useState(false);
  const [model, setModel] = useState(saved.model);
  const [baseUrl, setBaseUrl] = useState(saved.baseUrl);
  const [testing, setTesting] = useState(false);
  const [testResult, setTestResult] = useState<{ ok: boolean; message: string } | null>(null);
  const [error, setError] = useState('');
  const hasSavedKey = !!saved.apiKey.trim();

  useEffect(() => {
    if (!open) return;
    setApiKey('');
    setShowKey(false);
    setModel(saved.model || 'deepseek-chat');
    setBaseUrl(saved.baseUrl || DEEPSEEK_BASE_URL);
    setTesting(false);
    setTestResult(null);
    setError('');
    // 只在打开时初始化；已保存的 Key 不回显到输入框。
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [open]);

  const buildDraft = () => ({
    apiKey: apiKey.trim() || saved.apiKey,
    model: model.trim() || 'deepseek-chat',
    baseUrl: baseUrl.trim() || DEEPSEEK_BASE_URL,
  });

  const testConnection = async () => {
    const draft = buildDraft();
    if (!draft.apiKey) {
      setError('请先填写 DeepSeek API Key。');
      return;
    }
    setError('');
    setTestResult(null);
    setTesting(true);
    const startedAt = performance.now();
    try {
      const reply = await testDeepSeekConnection(draft);
      const elapsed = Math.round(performance.now() - startedAt);
      setTestResult({ ok: true, message: `连接成功 · ${elapsed} ms${reply ? ` · ${reply.slice(0, 24)}` : ''}` });
    } catch (caught) {
      setTestResult({ ok: false, message: caught instanceof Error ? caught.message : '测试失败，请检查 API Key 或网络。' });
    } finally {
      setTesting(false);
    }
  };

  const submit = (event: FormEvent) => {
    event.preventDefault();
    const draft = buildDraft();
    if (!draft.apiKey) {
      setError('请先填写 DeepSeek API Key。');
      return;
    }
    if (!model.trim()) {
      setError('请填写模型名称，例如 deepseek-chat。');
      return;
    }
    try {
      const url = new URL(draft.baseUrl);
      if (url.protocol !== 'https:' && !(url.protocol === 'http:' && ['localhost', '127.0.0.1', '::1'].includes(url.hostname))) {
        throw new Error('bad protocol');
      }
    } catch {
      setError('接口地址格式不正确；默认应填 https://api.deepseek.com。');
      return;
    }
    setState((prev) => ({
      ...prev,
      settings: {
        ...prev.settings,
        deepseek: {
          apiKey: draft.apiKey,
          model: draft.model,
          baseUrl: draft.baseUrl.replace(/\/+$/, ''),
        },
      },
    }));
    notify('DeepSeek 设置已保存', 'success');
    onClose();
  };

  const removeKey = () => {
    setState((prev) => ({
      ...prev,
      settings: {
        ...prev.settings,
        deepseek: { ...prev.settings.deepseek, apiKey: '' },
      },
    }));
    setApiKey('');
    setTestResult(null);
    setError('');
    notify('已移除本机保存的 DeepSeek API Key');
    onClose();
  };

  return (
    <Sheet open={open} onClose={onClose} eyebrow="DEEPSEEK · BYOK" title="DeepSeek 智能辅助" size="tall">
      <form className="form-stack" onSubmit={submit}>
        <div className="ds-intro">
          <span className="ds-logo"><KeyRound size={22} /></span>
          <div>
            <h3>用你自己的 DeepSeek Key</h3>
            <p>生成训练复盘或推荐模板动作时才调用一次 API，按 DeepSeek 的实际用量计费。不开启任何后台自动请求。</p>
          </div>
        </div>
        <a
          className="ds-link"
          href="https://platform.deepseek.com/api_keys"
          target="_blank"
          rel="noreferrer"
        >
          去 DeepSeek 开放平台获取 API Key
          <ExternalLink size={14} />
        </a>
        <div className="field">
          <label htmlFor="ds-key">
            API Key
            {hasSavedKey && <span className="saved-key-badge"><Check size={12} />已保存</span>}
          </label>
          <div className="input-action-wrap">
            <input
              id="ds-key"
              className="input input-with-action"
              type={showKey ? 'text' : 'password'}
              placeholder={hasSavedKey ? '已保存，留空表示不修改' : 'sk-…'}
              autoComplete="off"
              autoCapitalize="none"
              autoCorrect="off"
              spellCheck={false}
              value={apiKey}
              onChange={(event) => {
                setApiKey(event.target.value);
                setError('');
                setTestResult(null);
              }}
            />
            <button
              type="button"
              className="input-action"
              onClick={() => setShowKey((value) => !value)}
              aria-label={showKey ? '隐藏 API Key' : '显示 API Key'}
            >
              {showKey ? <EyeOff size={17} /> : <Eye size={17} />}
            </button>
          </div>
          <p className="field-hint">
            纯静态页面没有服务器替你看管密钥：Key 只保存在这台设备的浏览器里，并直接发往 DeepSeek。不要在公共设备上保存；如果怀疑泄露，请立即去开放平台撤销。
          </p>
        </div>

        <div className="field-grid">
          <div className="field">
            <label htmlFor="ds-model">模型</label>
            <select
              id="ds-model"
              className="select"
              value={DEEPSEEK_MODELS.some((entry) => entry.id === model) ? model : '__custom__'}
              onChange={(event) => {
                if (event.target.value !== '__custom__') setModel(event.target.value);
                else setModel('');
                setTestResult(null);
              }}
            >
              {DEEPSEEK_MODELS.map((entry) => (
                <option key={entry.id} value={entry.id}>{entry.name}</option>
              ))}
              <option value="__custom__">自定义模型名称</option>
            </select>
            {(!DEEPSEEK_MODELS.some((entry) => entry.id === model) || model === '') && (
              <input
                className="input ds-custom-model"
                value={model}
                onChange={(event) => {
                  setModel(event.target.value);
                  setTestResult(null);
                }}
                placeholder="填写 DeepSeek 支持的模型 ID"
                aria-label="自定义模型 ID"
              />
            )}
          </div>
          <div className="field">
            <label htmlFor="ds-url">接口地址</label>
            <input
              id="ds-url"
              className="input"
              type="url"
              inputMode="url"
              autoCapitalize="none"
              autoCorrect="off"
              spellCheck={false}
              value={baseUrl}
              onChange={(event) => {
                setBaseUrl(event.target.value);
                setError('');
                setTestResult(null);
              }}
            />
          </div>
        </div>
        <p className="field-hint">日常复盘和动作推荐推荐 deepseek-chat（快、便宜）；deepseek-reasoner 会多花一点时间做推理。</p>

        {error && <div className="form-error-box" role="alert"><CircleAlert size={17} /><span>{error}</span></div>}
        {testResult && (
          <div className={`ds-test-result ${testResult.ok ? 'is-ok' : 'is-error'}`} role="status">
            {testResult.ok ? <Check size={17} /> : <CircleAlert size={17} />}
            <span>{testResult.message}</span>
          </div>
        )}

        <div className="ds-actions">
          <button type="button" className="btn btn-ghost" onClick={() => void testConnection()} disabled={testing}>
            {testing ? <LoaderCircle size={17} className="spin" /> : <PlugZap size={17} />}
            {testing ? '正在测试…' : '测试连接'}
          </button>
          <button type="submit" className="btn btn-primary">
            <ShieldCheck size={17} />
            保存设置
          </button>
        </div>
        {hasSavedKey && (
          <button type="button" className="text-btn btn-icon-danger ds-remove" onClick={removeKey}>
            <Trash2 size={15} />
            移除本机保存的 API Key
          </button>
        )}
        <p className="form-hint ds-cost-note">每次「生成复盘」或「AI 推荐动作」会各发送一条非流式请求；动作推荐会附带完整动作目录，输入量比复盘大一些。测试连接也会消耗极少量 token。若用代理/中转地址，请确认该地址与 DeepSeek API 兼容。</p>
      </form>
    </Sheet>
  );
}
