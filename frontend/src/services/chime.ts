/** Timbre propio, generado en el momento (no necesita archivos de audio) */
export type ChimeKind = 'order' | 'alert';

let context: AudioContext | null = null;

const audio = () => (context ??= new AudioContext());

/** Los celulares solo dejan sonar después de que la persona toca la pantalla al menos una vez */
export function unlockSoundOnFirstTouch() {
  const unlock = () => void audio().resume().catch(() => {});
  window.addEventListener('pointerdown', unlock, { once: true });
  return () => window.removeEventListener('pointerdown', unlock);
}

// Pedido: campana alegre que sube y se repite. Alerta: dos notas graves que bajan.
const TUNES: Record<ChimeKind, [frequency: number, start: number][]> = {
  order: [
    [784, 0],
    [988, 0.13],
    [1319, 0.26],
    [988, 0.55],
    [1319, 0.68],
  ],
  alert: [
    [587, 0],
    [440, 0.22],
  ],
};

export function playChime(kind: ChimeKind) {
  try {
    const ctx = audio();
    void ctx.resume();
    for (const [frequency, start] of TUNES[kind]) {
      const oscillator = ctx.createOscillator();
      const gain = ctx.createGain();
      const at = ctx.currentTime + start;
      oscillator.type = 'triangle';
      oscillator.frequency.value = frequency;
      gain.gain.setValueAtTime(0.0001, at);
      gain.gain.exponentialRampToValueAtTime(0.5, at + 0.02);
      gain.gain.exponentialRampToValueAtTime(0.0001, at + 0.45);
      oscillator.connect(gain).connect(ctx.destination);
      oscillator.start(at);
      oscillator.stop(at + 0.5);
    }
  } catch {
    // Sin audio disponible: queda el aviso en pantalla
  }
  navigator.vibrate?.(kind === 'order' ? [200, 100, 200, 100, 300] : [150, 100, 150]);
}
