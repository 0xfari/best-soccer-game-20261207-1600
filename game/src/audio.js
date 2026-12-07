// Synthesized match sounds. One job: whistle, kick and crowd cheer from WebAudio only.
// No audio files, nothing fetched. Everything is guarded: silence is always acceptable.
export function makeSfx() {
  let ac = null;
  let muted = false;

  function ensure() {
    if (!ac) {
      try {
        const Ctor = window.AudioContext || window.webkitAudioContext;
        ac = new Ctor();
      } catch (e) {
        ac = null;
      }
    }
    if (ac && ac.state === 'suspended') ac.resume();
    return ac;
  }

  function tone(freq, dur, type, vol, slideTo, delay) {
    const c = ensure();
    if (!c || muted) return;
    try {
      const t0 = c.currentTime + (delay || 0);
      const o = c.createOscillator();
      const g = c.createGain();
      o.type = type;
      o.frequency.setValueAtTime(freq, t0);
      if (slideTo) o.frequency.exponentialRampToValueAtTime(slideTo, t0 + dur);
      g.gain.setValueAtTime(0.0001, t0);
      g.gain.exponentialRampToValueAtTime(vol, t0 + 0.015);
      g.gain.exponentialRampToValueAtTime(0.0001, t0 + dur);
      o.connect(g);
      g.connect(c.destination);
      o.start(t0);
      o.stop(t0 + dur + 0.05);
    } catch (e) { /* silent */ }
  }

  function noiseBurst(dur, vol, freq, delay) {
    const c = ensure();
    if (!c || muted) return;
    try {
      const t0 = c.currentTime + (delay || 0);
      const len = Math.floor(c.sampleRate * dur);
      const buf = c.createBuffer(1, len, c.sampleRate);
      const d = buf.getChannelData(0);
      for (let i = 0; i < len; i++) d[i] = (Math.random() * 2 - 1) * (1 - i / len);
      const src = c.createBufferSource();
      src.buffer = buf;
      const f = c.createBiquadFilter();
      f.type = 'bandpass';
      f.frequency.value = freq;
      f.Q.value = 0.8;
      const g = c.createGain();
      g.gain.setValueAtTime(vol, t0);
      g.gain.exponentialRampToValueAtTime(0.0001, t0 + dur);
      src.connect(f);
      f.connect(g);
      g.connect(c.destination);
      src.start(t0);
    } catch (e) { /* silent */ }
  }

  return {
    unlock() { ensure(); },
    toggleMute() { muted = !muted; return muted; },
    get muted() { return muted; },
    kick() {
      tone(150, 0.09, 'sine', 0.5, 55, 0);
      noiseBurst(0.05, 0.22, 900, 0);
    },
    whistle(n) {
      for (let i = 0; i < n; i++) tone(2300, 0.22, 'square', 0.09, 0, i * 0.32);
    },
    cheer() {
      noiseBurst(1.8, 0.4, 1000, 0);
      tone(660, 0.5, 'triangle', 0.06, 880, 0.05);
      tone(880, 0.5, 'triangle', 0.05, 660, 0.15);
    },
  };
}
