import { Capacitor } from '@capacitor/core';
import { Haptics, ImpactStyle } from '@capacitor/haptics';

// Beep de lector de súper: tono cuadrado corto y agudo, generado con Web Audio (sin archivos de audio).
const FREQ_HZ = 2700;
const DURATION_S = 0.1;
const VOLUME = 0.15;

let ctx: AudioContext | null = null;

function audio(): AudioContext | null {
  if (ctx) return ctx;
  const Ctor = window.AudioContext ?? (window as unknown as { webkitAudioContext?: typeof AudioContext }).webkitAudioContext;
  if (!Ctor) return null;
  ctx = new Ctor();
  return ctx;
}

// El WebView solo deja sonar audio después de un toque del usuario: el primer toque en la app desbloquea el contexto
function unlockOnGesture() {
  const unlock = () => {
    void audio()?.resume().catch(() => undefined);
    document.removeEventListener('pointerdown', unlock, true);
  };
  document.addEventListener('pointerdown', unlock, true);
}
unlockOnGesture();

export function scanBeep() {
  const ac = audio();
  if (ac) {
    if (ac.state === 'suspended') void ac.resume().catch(() => undefined);
    const t = ac.currentTime;
    const osc = ac.createOscillator();
    const gain = ac.createGain();
    osc.type = 'square';
    osc.frequency.value = FREQ_HZ;
    // Subida y bajada de 5 ms para que no truene al empezar y terminar
    gain.gain.setValueAtTime(0, t);
    gain.gain.linearRampToValueAtTime(VOLUME, t + 0.005);
    gain.gain.setValueAtTime(VOLUME, t + DURATION_S - 0.005);
    gain.gain.linearRampToValueAtTime(0, t + DURATION_S);
    osc.connect(gain).connect(ac.destination);
    osc.start(t);
    osc.stop(t + DURATION_S);
  }

  if (Capacitor.isNativePlatform()) void Haptics.impact({ style: ImpactStyle.Medium }).catch(() => undefined);
  else navigator.vibrate?.(40);
}
