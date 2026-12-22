import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useRef,
  useState,
  type Dispatch,
  type ReactNode,
  type SetStateAction,
} from 'react';
import { STORAGE_KEY } from './constants';
import type { AppState, ToastMessage, ToastTone } from './types';
import { createInitialState } from './lib/seed';
import { hydrateState, loadState, saveState } from './lib/storage';

interface FitnessContextValue {
  state: AppState;
  setState: Dispatch<SetStateAction<AppState>>;
  toasts: ToastMessage[];
  notify: (text: string, tone?: ToastTone) => void;
  dismissToast: (id: number) => void;
  storageError: boolean;
}

const FitnessContext = createContext<FitnessContextValue | null>(null);

export function FitnessProvider({ children }: { children: ReactNode }) {
  const [state, setState] = useState<AppState>(() => loadState() ?? createInitialState());
  const [toasts, setToasts] = useState<ToastMessage[]>([]);
  const [storageError, setStorageError] = useState(false);
  const nextToastId = useRef(0);
  const timers = useRef(new Map<number, ReturnType<typeof setTimeout>>());

  useEffect(() => {
    const ok = saveState(state);
    setStorageError(!ok);
  }, [state]);

  useEffect(() => {
    const onStorage = (event: StorageEvent) => {
      if (event.key !== STORAGE_KEY || !event.newValue) return;
      try {
        const incoming = hydrateState(JSON.parse(event.newValue));
        if (incoming) setState(incoming);
      } catch {
        // 忽略来自其它标签页的损坏数据；本地有效状态保持不变。
      }
    };
    window.addEventListener('storage', onStorage);
    return () => window.removeEventListener('storage', onStorage);
  }, []);

  useEffect(
    () => () => {
      timers.current.forEach((timer) => clearTimeout(timer));
      timers.current.clear();
    },
    [],
  );

  const dismissToast = useCallback((id: number) => {
    setToasts((current) => current.filter((toast) => toast.id !== id));
    const timer = timers.current.get(id);
    if (timer) {
      clearTimeout(timer);
      timers.current.delete(id);
    }
  }, []);

  const notify = useCallback(
    (text: string, tone: ToastTone = 'default') => {
      nextToastId.current += 1;
      const id = nextToastId.current;
      // 最多同时保留两条，避免连续操作时把顶部内容盖住。
      setToasts((current) => [...current.slice(-1), { id, text, tone }]);
      const timer = setTimeout(() => {
        setToasts((current) => current.filter((toast) => toast.id !== id));
        timers.current.delete(id);
      }, 3200);
      timers.current.set(id, timer);
    },
    [],
  );

  return (
    <FitnessContext.Provider
      value={{ state, setState, toasts, notify, dismissToast, storageError }}
    >
      {children}
    </FitnessContext.Provider>
  );
}

export function useFitness(): FitnessContextValue {
  const value = useContext(FitnessContext);
  if (!value) throw new Error('useFitness 必须在 FitnessProvider 内使用');
  return value;
}
