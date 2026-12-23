let audioContext: AudioContext | null = null;
let primed: AudioContext | null = null;

function getAudioContext(): AudioContext | null {
  try {
    const Ctor = window.AudioContext ?? (window as unknown as { webkitAudioContext?: typeof AudioContext }).webkitAudioContext;
    if (!Ctor) return null;
    if (!audioContext || audioContext.state === 'closed') audioContext = new Ctor();
    return audioContext;
  } catch {
    return null;
  }
}

/** 在用户点击“完成一组”的手势里调用，让稍后的计时结束提示音在 iOS 上更有机会播放。 */
export function unlockAudio(): void {
  const context = getAudioContext();
  if (!context) return;
  try {
    if (context.state !== 'running') void context.resume().catch(() => undefined);
    // Start a silent sample during the gesture itself, including after a call or screen lock.
    if (context !== primed || context.state !== 'running') {
      const source = context.createBufferSource();
      source.buffer = context.createBuffer(1, 1, context.sampleRate);
      source.connect(context.destination);
      source.start();
      primed = context;
    }
  } catch {
    // Audio is optional; the timer and the visual reminder must keep working.
  }
}

export function playRestChime(): void {
  const context = getAudioContext();
  if (!context) return;
  try {
    unlockAudio();
    const now = context.currentTime + 0.04;
    [880, 1174.66].forEach((frequency, index) => {
      const oscillator = context.createOscillator();
      const gain = context.createGain();
      oscillator.type = 'sine';
      oscillator.frequency.value = frequency;
      gain.gain.setValueAtTime(0.0001, now + index * 0.18);
      gain.gain.exponentialRampToValueAtTime(0.22, now + index * 0.18 + 0.025);
      gain.gain.exponentialRampToValueAtTime(0.0001, now + index * 0.18 + 0.28);
      oscillator.connect(gain).connect(context.destination);
      oscillator.start(now + index * 0.18);
      oscillator.stop(now + index * 0.18 + 0.32);
    });
  } catch {
    // 静音模式或系统限制下静默失败，计时仍然结束。
  }
}

export function tapHaptic(duration = 8): void {
  try {
    navigator.vibrate?.(duration);
  } catch {
    // iOS Safari 目前不支持振动，忽略即可。
  }
}
