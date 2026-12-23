import primeUrl from '../assets/prime.wav?no-inline';
import restUrl from '../assets/rest.wav?no-inline';

let player: HTMLAudioElement | undefined;
let context: AudioContext | undefined;
let ready = false;
let stopCurrent: (()=>void) | undefined;

// Reuse the exact media element activated during a tap. The 50 ms silent
// clip finishes by itself; no audio runs during the rest countdown.
export function unlockAudio(): void {
  try {
    if (!ready && !stopCurrent) {
      const audio = player ??= new Audio(primeUrl);
      if (audio.paused) {
        audio.src = primeUrl;
        audio.loop = false;
        void audio.play().then(()=>{ready=true;}).catch(()=>{});
      }
    }
  } catch { /* Fall back to Web Audio. */ }
  try {
    if (!context || context.state === 'closed') context = new AudioContext();
    if (context.state !== 'running') void context.resume().catch(()=>{});
    const source = context.createBufferSource();
    source.buffer = context.createBuffer(1,1,context.sampleRate);
    source.connect(context.destination);
    source.start();
  } catch { /* The visual reminder remains available. */ }
}

function ring(loop:boolean) {
  stopCurrent?.();
  let stopped = false;
  let timer: number | undefined;
  let output: GainNode | undefined;
  let fallback = false;
  try { player ??= new Audio(); } catch { /* Web Audio only. */ }
  const audio = player;
  function stop() {
    if (stopped) return;
    stopped = true;
    clearTimeout(timer);
    output?.disconnect();
    if (audio) {
      audio.onended = audio.onerror = null;
      audio.pause();
      audio.loop = false;
      audio.currentTime = 0;
    }
    if (stopCurrent === stop) stopCurrent = undefined;
  }
  stopCurrent = stop;

  // Never queue a tone on a suspended clock: it would play on the next tap.
  function chime() {
    if (stopped) return;
    const ctx = context;
    if (!ctx || ctx.state !== 'running') {
      void ctx?.resume().catch(()=>{});
      if (loop) timer = window.setTimeout(chime,500);
      else stop();
      return;
    }
    try {
      output?.disconnect();
      output = ctx.createGain();
      output.connect(ctx.destination);
      const start = ctx.currentTime + 0.02;
      [880,1174.66].forEach((hz,i)=>{
        const tone = ctx.createOscillator();
        const gain = ctx.createGain();
        const time = start + i*0.21;
        tone.frequency.value = hz;
        gain.gain.setValueAtTime(0.0001,time);
        gain.gain.exponentialRampToValueAtTime(0.3,time+0.02);
        gain.gain.exponentialRampToValueAtTime(0.0001,time+0.55);
        tone.connect(gain).connect(output!);
        tone.start(time);
        tone.stop(time+0.56);
      });
    } catch { /* No audio device available. */ }
    timer = window.setTimeout(loop ? chime : stop,loop ? 2000 : 900);
  }
  function useFallback() {
    if (stopped || fallback) return;
    fallback = true;
    clearTimeout(timer);
    audio?.pause();
    ready = false;
    chime();
  }
  if (!audio) useFallback();
  else {
    try {
      audio.src = restUrl;
      audio.loop = loop;
      audio.onended = stop;
      audio.onerror = useFallback;
      timer = window.setTimeout(useFallback,1200);
      void audio.play().then(()=>{
        if (stopped || fallback) return;
        clearTimeout(timer);
        ready = true;
      }).catch(useFallback);
    } catch { useFallback(); }
  }
  return stop;
}

export function startRestAlarm() {
  return ring(true);
}

export function playRestChime() {
  unlockAudio();
  ring(false);
}

export function tapHaptic(duration = 8): void {
  try {
    navigator.vibrate?.(duration);
  } catch {
    // iOS Safari 目前不支持振动，忽略即可。
  }
}
