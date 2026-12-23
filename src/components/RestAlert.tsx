import { useEffect, useRef } from 'react';
import { BellRing } from 'lucide-react';
import { playRestChime, tapHaptic } from '../lib/feedback';
import { useFitness } from '../store';
import { Sheet } from './Sheet';

interface RestAlertProps {
  blocked: boolean;
  message: string;
  onDismiss: () => void;
  onStart?: () => void;
  onExtend?: () => void;
}

export function RestAlert({ blocked, message, onDismiss, onStart, onExtend }: RestAlertProps) {
  const { state } = useFitness();
  const played = useRef(false);
  useEffect(() => {
    if (played.current) return;
    played.current = true;
    if (state.settings.restSound) playRestChime();
    tapHaptic(120);
  }, [state.settings.restSound]);

  // 其他弹窗打开时照常提示声音，等关闭后再展示，避免两层焦点锁冲突。
  return (
    <Sheet open={!blocked} title="休息结束" size="auto" onClose={onDismiss}>
      <div className="rest-alert" role="alert">
        <BellRing size={22} aria-hidden="true" />
        <strong>{message}</strong>
      </div>
      <div className="sheet-actions">
        {onExtend && <button type="button" className="btn btn-ghost" onClick={onExtend}>再休息 30 秒</button>}
        <button type="button" className="btn btn-primary" onClick={onStart ?? onDismiss}>
          {onStart ? '开始下一组' : onExtend ? '知道了' : '继续填写'}
        </button>
      </div>
    </Sheet>
  );
}
