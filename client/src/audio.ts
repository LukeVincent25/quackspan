let ctx: AudioContext | null = null
let muted = typeof localStorage !== 'undefined' && localStorage.getItem('quackspan-muted') === '1'

export function isMuted(): boolean {
  return muted
}

export function setMuted(next: boolean) {
  muted = next
  try {
    localStorage.setItem('quackspan-muted', next ? '1' : '0')
  } catch {
    /* private mode */
  }
  if (!next) ensure()
}

function ensure(): AudioContext | null {
  if (muted) return null
  try {
    if (!ctx) {
      const AC = window.AudioContext || (window as unknown as { webkitAudioContext?: typeof AudioContext }).webkitAudioContext
      if (!AC) return null
      ctx = new AC()
    }
    if (ctx.state === 'suspended') void ctx.resume()
    return ctx
  } catch {
    return null
  }
}

function tone(audio: AudioContext, type: OscillatorType, freq: number, freqEnd: number, delay: number, dur: number, peak: number) {
  const osc = audio.createOscillator()
  const gain = audio.createGain()
  const t = audio.currentTime + delay
  osc.type = type
  osc.frequency.setValueAtTime(Math.max(40, freq), t)
  osc.frequency.exponentialRampToValueAtTime(Math.max(40, freqEnd), t + dur)
  gain.gain.setValueAtTime(0.0001, t)
  gain.gain.exponentialRampToValueAtTime(peak, t + Math.min(0.03, dur * 0.3))
  gain.gain.exponentialRampToValueAtTime(0.0001, t + dur)
  osc.connect(gain).connect(audio.destination)
  osc.start(t)
  osc.stop(t + dur + 0.02)
}

function noise(audio: AudioContext, seconds: number, freq: number, q: number, peak: number, delay = 0) {
  const length = Math.max(1, Math.floor(audio.sampleRate * seconds))
  const buffer = audio.createBuffer(1, length, audio.sampleRate)
  const data = buffer.getChannelData(0)
  for (let i = 0; i < length; i++) data[i] = (Math.random() * 2 - 1) * (1 - i / length)
  const source = audio.createBufferSource()
  source.buffer = buffer
  const filter = audio.createBiquadFilter()
  filter.type = 'bandpass'
  filter.frequency.value = freq
  filter.Q.value = q
  const gain = audio.createGain()
  const t = audio.currentTime + delay
  gain.gain.setValueAtTime(0.0001, t)
  gain.gain.exponentialRampToValueAtTime(peak, t + 0.015)
  gain.gain.exponentialRampToValueAtTime(0.0001, t + seconds)
  source.connect(filter).connect(gain).connect(audio.destination)
  source.start(t)
}

export function unlockAudio() {
  ensure()
}

export function playPlop(size = 1) {
  const audio = ensure()
  if (!audio) return
  const body = 240 - Math.min(3, size) * 28
  tone(audio, 'sine', body, 62, 0, 0.16 + size * 0.03, 0.045 + size * 0.02)
  noise(audio, 0.08 + size * 0.02, 500 - size * 40, 0.6, 0.03 + size * 0.015)
}

export function playQuack(mood: 'small' | 'big' | 'proud' = 'small') {
  const audio = ensure()
  if (!audio) return
  const base = mood === 'big' ? 480 : mood === 'proud' ? 620 : 760
  const notes = mood === 'small' ? 2 : 3
  for (let i = 0; i < notes; i++) {
    tone(audio, 'triangle', base - i * 70, base * 0.45 - i * 40, i * 0.07, 0.11, 0.05)
    tone(audio, 'square', base * 1.5 - i * 40, base * 0.7, i * 0.07, 0.06, 0.012)
  }
}

export function playWhoosh() {
  const audio = ensure()
  if (!audio) return
  noise(audio, 0.18, 1800, 0.4, 0.04)
  tone(audio, 'sine', 620, 180, 0, 0.16, 0.03)
}

export function playShimmer() {
  const audio = ensure()
  if (!audio) return
  ;[880, 1174, 1568, 1976].forEach((freq, index) => tone(audio, 'sine', freq, freq * 1.02, index * 0.045, 0.18, 0.035))
}

export function playThump() {
  const audio = ensure()
  if (!audio) return
  tone(audio, 'sine', 110, 42, 0, 0.22, 0.12)
  noise(audio, 0.12, 180, 0.8, 0.05)
}

export function playSplash(power = 1) {
  const audio = ensure()
  if (!audio) return
  noise(audio, 0.16 + power * 0.08, 980 - power * 80, 0.7, 0.05 + power * 0.03)
  tone(audio, 'sine', 320 - power * 30, 80, 0, 0.18, 0.04 + power * 0.02)
}

export function playCrunch() {
  const audio = ensure()
  if (!audio) return
  noise(audio, 0.09, 420, 1.4, 0.07)
  tone(audio, 'triangle', 180, 70, 0, 0.1, 0.05)
}

export function playCoin() {
  const audio = ensure()
  if (!audio) return
  tone(audio, 'sine', 988, 988, 0, 0.22, 0.05)
  tone(audio, 'sine', 1318, 1318, 0.08, 0.26, 0.045)
}

export function playLastHit() {
  playCoin()
  const audio = ensure()
  if (!audio) return
  ;[784, 988, 1174, 1568].forEach((freq, index) => tone(audio, 'triangle', freq, freq, index * 0.07, 0.2, 0.04))
}

export function playMythicChord() {
  const audio = ensure()
  if (!audio) return
  ;[392, 494, 587, 784, 988, 1174].forEach((freq, index) => tone(audio, 'triangle', freq, freq, index * 0.07, 0.34, 0.05))
  tone(audio, 'sine', 196, 98, 0, 0.4, 0.06)
}

export function playFanfare() {
  const audio = ensure()
  if (!audio) return
  ;[523, 659, 784, 1046].forEach((freq, index) => tone(audio, 'triangle', freq, freq, index * 0.08, 0.28, 0.045))
}

export function playVictory() {
  const audio = ensure()
  if (!audio) return
  ;[523, 659, 784, 1046, 784, 1174].forEach((freq, index) => tone(audio, 'triangle', freq, freq, index * 0.11, 0.32, 0.05))
  tone(audio, 'sine', 523, 523, 0.7, 0.6, 0.04)
}
