// Tumbleworks sounds: every effect is synthesised with WebAudio, so the
// game ships no audio files and makes no network request. The context is
// created on the first user gesture; before that the game stays silent.
export function createAudio() {
  let ctx = null;
  let muted = false;
  const audio = {
    get muted() {
      return muted;
    },
    unlock() {
      if (!ctx) {
        try {
          ctx = new (window.AudioContext || window.webkitAudioContext)();
        } catch {
          ctx = null;
        }
      }
      if (ctx && ctx.state === 'suspended') void ctx.resume();
    },
    toggleMute() {
      muted = !muted;
      return muted;
    },
    tone(freq, dur, type, vol, slideTo) {
      if (!ctx || muted) return;
      const t = ctx.currentTime;
      const osc = ctx.createOscillator();
      const gain = ctx.createGain();
      osc.type = type || 'sine';
      osc.frequency.setValueAtTime(freq, t);
      if (slideTo) osc.frequency.exponentialRampToValueAtTime(slideTo, t + dur);
      gain.gain.setValueAtTime(vol || 0.12, t);
      gain.gain.exponentialRampToValueAtTime(0.001, t + dur);
      osc.connect(gain).connect(ctx.destination);
      osc.start(t);
      osc.stop(t + dur + 0.02);
    },
    noise(dur, vol, lowFreq) {
      if (!ctx || muted) return;
      const t = ctx.currentTime;
      const len = Math.floor(ctx.sampleRate * dur);
      const buffer = ctx.createBuffer(1, len, ctx.sampleRate);
      const data = buffer.getChannelData(0);
      for (let i = 0; i < len; i++) data[i] = (Math.random() * 2 - 1) * (1 - i / len);
      const src = ctx.createBufferSource();
      src.buffer = buffer;
      const filter = ctx.createBiquadFilter();
      filter.type = 'lowpass';
      filter.frequency.value = lowFreq || 800;
      const gain = ctx.createGain();
      gain.gain.setValueAtTime(vol || 0.2, t);
      gain.gain.exponentialRampToValueAtTime(0.001, t + dur);
      src.connect(filter).connect(gain).connect(ctx.destination);
      src.start(t);
    },
    playEvents(events) {
      for (const e of events) {
        if (e === 'place') audio.tone(520, 0.07, 'triangle', 0.08);
        else if (e === 'thud') audio.noise(0.09, 0.1, 300);
        else if (e === 'launch') {
          audio.noise(0.5, 0.14, 1200);
          audio.tone(180, 0.5, 'sawtooth', 0.06, 720);
        } else if (e === 'boom') {
          audio.noise(0.7, 0.3, 500);
          audio.tone(70, 0.6, 'sine', 0.25, 32);
        } else if (e === 'win') {
          [523, 659, 784, 1047].forEach((f, i) => {
            setTimeout(() => audio.tone(f, 0.18, 'triangle', 0.1), i * 90);
          });
        }
      }
    },
  };
  return audio;
}
