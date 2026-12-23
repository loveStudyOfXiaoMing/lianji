import { useEffect, useId, useRef, useState } from 'react';
import { BellRing, X } from 'lucide-react';
import { createPortal } from 'react-dom';
import { startRestAlarm, tapHaptic } from '../lib/feedback';
import { useFitness } from '../store';

/** Only request a screen lock for an active rest, never for the whole session. */
export function useRestScreenLock(active: boolean) {
  const { state } = useFitness();
  const enabled = active && state.settings.restKeepAwake;
  useEffect(() => {
    if (!enabled || !navigator.wakeLock) return;
    let lock: WakeLockSentinel | undefined;
    let disposed = false;
    let pending = false;
    const update = async () => {
      if (document.hidden || pending || (lock && !lock.released)) return;
      pending = true;
      try {
        lock = await navigator.wakeLock.request('screen');
        if (disposed || document.hidden) await lock.release();
      } catch {
        // Low power mode and browser policies can refuse a wake lock.
      } finally {
        pending = false;
      }
    };
    void update();
    document.addEventListener('visibilitychange', update);
    return () => {
      disposed = true;
      document.removeEventListener('visibilitychange', update);
      void lock?.release().catch(() => {});
    };
  }, [enabled]);
}

interface RestAlertProps {
  blocked: boolean;
  message: string;
  onDismiss: () => void;
  onStart?: () => void;
  onExtend?: () => void;
}

export function RestAlert({ blocked, message, onDismiss, onStart, onExtend }: RestAlertProps) {
  const { state } = useFitness();
  const silence = useRef<(() => void) | undefined>(undefined);
  const respond = (action: () => void) => {
    silence.current?.();
    action();
  };
  const title = useId();
  const description = useId();
  const dialog = useRef<HTMLDialogElement>(null);
  const [visible, setVisible] = useState(!document.hidden);
  useEffect(() => {
    const update = () => setVisible(!document.hidden);
    document.addEventListener('visibilitychange', update);
    window.addEventListener('pageshow', update);
    update();
    return () => {
      document.removeEventListener('visibilitychange', update);
      window.removeEventListener('pageshow', update);
    };
  }, []);
  useEffect(() => {
    const node = dialog.current;
    if (blocked || !visible || !node) return;
    node.showModal();
    tapHaptic(120);
    silence.current = state.settings.restSound ? startRestAlarm() : undefined;
    return () => {
      silence.current?.();
      silence.current = undefined;
      node.close();
    };
  }, [visible, blocked, state.settings.restSound]);

  if (blocked || !visible) return null;
  return createPortal(
    <dialog ref={dialog} className="rest-popup" aria-labelledby={title} aria-describedby={description}
      onCancel={event => { event.preventDefault(); respond(onDismiss); }}>
      <button type="button" aria-label="关闭" className="rest-popup-close" onClick={()=>respond(onDismiss)}><X size={18} /></button>
      <BellRing size={32} aria-hidden="true" />
      <h2 id={title}>休息结束</h2>
      <p id={description} role="alert">{message}</p>
      <div className="rest-popup-actions">
        {onExtend && <button type="button" className="btn btn-ghost" onClick={()=>respond(onExtend)}>再休息 30 秒</button>}
        <button type="button" className="btn btn-primary" onClick={()=>respond(onStart ?? onDismiss)}>
          {onStart ? '开始下一组' : onExtend ? '知道了' : '继续填写'}
        </button>
      </div>
    </dialog>, document.body
  );
}
