// STARLIGHT DRIFT — sound: every effect is synthesised live with WebAudio,
// so the game ships no audio files at all. Nothing plays until the player
// has pressed a key or clicked, and M mutes everything.

let context = null;
let muted = false;
let thrustNodes = null;

/** Create the audio context on the first user gesture. Safe to call anytime. */
export function unlockAudio() {
  if (context === null) {
    try {
      const AudioContextClass = window.AudioContext || window.webkitAudioContext;
      context = new AudioContextClass();
    } catch {
      context = null;
    }
  }
  if (context !== null && context.state === 'suspended') context.resume();
}

/** Mute or unmute; returns the new muted state. */
export function toggleMute() {
  muted = !muted;
  if (muted) stopThrustSound();
  return muted;
}

export function isMuted() {
  return muted;
}

function tone(freq, duration, type, volume, when = 0) {
  if (context === null || muted) return;
  const start = context.currentTime + when;
  const osc = context.createOscillator();
  const gain = context.createGain();
  osc.type = type;
  osc.frequency.setValueAtTime(freq, start);
  gain.gain.setValueAtTime(0, start);
  gain.gain.linearRampToValueAtTime(volume, start + 0.015);
  gain.gain.exponentialRampToValueAtTime(0.0001, start + duration);
  osc.connect(gain);
  gain.connect(context.destination);
  osc.start(start);
  osc.stop(start + duration + 0.05);
}

/** A short blip for a button or a scan lock. */
export function playBlip() {
  tone(660, 0.08, 'sine', 0.12);
}

/** The scan ping: two notes that fall away, like sonar in the dark. */
export function playScan() {
  tone(880, 0.35, 'sine', 0.14);
  tone(587, 0.5, 'sine', 0.1, 0.09);
}

/** A discovery lands: a small rising arpeggio. */
export function playDiscovery() {
  tone(523, 0.16, 'triangle', 0.16);
  tone(659, 0.16, 'triangle', 0.16, 0.1);
  tone(784, 0.3, 'triangle', 0.18, 0.2);
}

/** A fuel cell picked up: a warm two-note chime. */
export function playPickup() {
  tone(392, 0.12, 'sine', 0.14);
  tone(523, 0.18, 'sine', 0.14, 0.08);
}

/** The mission complete fanfare. */
export function playWin() {
  tone(523, 0.2, 'triangle', 0.16);
  tone(659, 0.2, 'triangle', 0.16, 0.14);
  tone(784, 0.2, 'triangle', 0.16, 0.28);
  tone(1047, 0.5, 'triangle', 0.18, 0.42);
}

/** The mission lost drone: low, slow, final. */
export function playLose() {
  tone(220, 0.9, 'sawtooth', 0.07);
  tone(165, 1.2, 'sawtooth', 0.06, 0.25);
}

/** The engine hum while thrusting: a filtered noise loop, started and stopped. */
export function startThrustSound() {
  if (context === null || muted || thrustNodes !== null) return;
  const bufferSize = context.sampleRate * 1;
  const buffer = context.createBuffer(1, bufferSize, context.sampleRate);
  const data = buffer.getChannelData(0);
  for (let i = 0; i < bufferSize; i += 1) data[i] = Math.random() * 2 - 1;
  const source = context.createBufferSource();
  source.buffer = buffer;
  source.loop = true;
  const filter = context.createBiquadFilter();
  filter.type = 'lowpass';
  filter.frequency.value = 420;
  const gain = context.createGain();
  gain.gain.value = 0.05;
  source.connect(filter);
  filter.connect(gain);
  gain.connect(context.destination);
  source.start();
  thrustNodes = { source, gain };
}

export function stopThrustSound() {
  if (thrustNodes === null) return;
  try {
    thrustNodes.gain.gain.value = 0;
    thrustNodes.source.stop();
  } catch {
    // Already stopped; nothing to do.
  }
  thrustNodes = null;
}
