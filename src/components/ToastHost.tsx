import { CircleAlert, CircleCheck, Info, X } from 'lucide-react';
import { useFitness } from '../store';

export function ToastHost() {
  const { toasts, dismissToast } = useFitness();
  if (!toasts.length) return null;
  return (
    <div className="toast-host" aria-live="polite" aria-atomic="false">
      {toasts.map((toast) => (
        <div key={toast.id} className={`toast toast-${toast.tone}`} role="status">
          {toast.tone === 'success' ? (
            <CircleCheck size={18} />
          ) : toast.tone === 'warn' ? (
            <CircleAlert size={18} />
          ) : (
            <Info size={18} />
          )}
          <span>{toast.text}</span>
          <button
            type="button"
            className="toast-x"
            onClick={() => dismissToast(toast.id)}
            aria-label="关闭提示"
          >
            <X size={14} />
          </button>
        </div>
      ))}
    </div>
  );
}
