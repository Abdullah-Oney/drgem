/**
 * Procedural Web Audio API vehicle & highway sound synthesizer.
 * Zero external audio files required; reacts continuously to RPM, throttle,
 * speed, braking, tire slip, rumble strips, horn, signals, and collisions.
 */
export class AudioManager {
  constructor(masterVolume = 0.8, engineVolume = 0.75) {
    this.ctx = null;
    this.initialized = false;
    this.muted = false;
    this.masterVolume = masterVolume;
    this.engineVolume = engineVolume;

    this.masterGain = null;
    this.engineBus = null;
    this.sfxBus = null;

    // Continuous nodes
    this.engOsc1 = null;
    this.engOsc2 = null;
    this.engSub = null;
    this.engFilter = null;
    this.engGain = null;

    this.roadNoiseGain = null;
    this.roadFilter = null;
    this.windGain = null;
    this.screechGain = null;
    this.brakeGain = null;
    this.rumbleGain = null;
    this.rumbleOsc = null;

    // Horn nodes
    this.hornActive = false;
    this.hornGain = null;
    this.hornOsc1 = null;
    this.hornOsc2 = null;

    this.noiseBuffer = null;
  }

  init() {
    if (this.initialized) {
      if (this.ctx && this.ctx.state === 'suspended') {
        this.ctx.resume().catch(() => {});
      }
      return;
    }

    const AudioCtx = window.AudioContext || window.webkitAudioContext;
    if (!AudioCtx) return;

    try {
      this.ctx = new AudioCtx();
      this.masterGain = this.ctx.createGain();
      this.masterGain.gain.value = this.masterVolume;
      this.masterGain.connect(this.ctx.destination);

      this.engineBus = this.ctx.createGain();
      this.engineBus.gain.value = this.engineVolume;
      this.engineBus.connect(this.masterGain);

      this.sfxBus = this.ctx.createGain();
      this.sfxBus.gain.value = 0.9;
      this.sfxBus.connect(this.masterGain);

      this.noiseBuffer = this.createNoiseBuffer(2.0);

      this.setupEngineSynth();
      this.setupRoadAndAmbientSynth();
      this.setupHornSynth();

      this.initialized = true;
    } catch {
      this.initialized = false;
    }
  }

  createNoiseBuffer(durationSec) {
    const sampleRate = this.ctx.sampleRate;
    const length = Math.floor(sampleRate * durationSec);
    const buffer = this.ctx.createBuffer(1, length, sampleRate);
    const data = buffer.getChannelData(0);
    let lastOut = 0;
    for (let i = 0; i < length; i++) {
      const white = Math.random() * 2 - 1;
      // Smooth brown/pink blend for warmer automotive noise
      lastOut = (lastOut + 0.06 * white) / 1.06;
      data[i] = lastOut * 2.4 + white * 0.25;
    }
    return buffer;
  }

  setupEngineSynth() {
    this.engFilter = this.ctx.createBiquadFilter();
    this.engFilter.type = 'lowpass';
    this.engFilter.frequency.value = 260;
    this.engFilter.Q.value = 2.2;

    this.engGain = this.ctx.createGain();
    this.engGain.gain.value = 0.12;

    this.engOsc1 = this.ctx.createOscillator();
    this.engOsc1.type = 'sawtooth';
    this.engOsc1.frequency.value = 48;

    this.engOsc2 = this.ctx.createOscillator();
    this.engOsc2.type = 'triangle';
    this.engOsc2.frequency.value = 96;

    this.engSub = this.ctx.createOscillator();
    this.engSub.type = 'sine';
    this.engSub.frequency.value = 28;

    const osc1Gain = this.ctx.createGain();
    osc1Gain.gain.value = 0.34;
    const osc2Gain = this.ctx.createGain();
    osc2Gain.gain.value = 0.28;
    const subGain = this.ctx.createGain();
    subGain.gain.value = 0.45;

    this.engOsc1.connect(osc1Gain).connect(this.engFilter);
    this.engOsc2.connect(osc2Gain).connect(this.engFilter);
    this.engSub.connect(subGain).connect(this.engFilter);
    this.engFilter.connect(this.engGain).connect(this.engineBus);

    this.engOsc1.start();
    this.engOsc2.start();
    this.engSub.start();
  }

  setupRoadAndAmbientSynth() {
    // 1. Tire & Asphalt Rolling Noise
    const roadSrc = this.ctx.createBufferSource();
    roadSrc.buffer = this.noiseBuffer;
    roadSrc.loop = true;

    this.roadFilter = this.ctx.createBiquadFilter();
    this.roadFilter.type = 'bandpass';
    this.roadFilter.frequency.value = 320;
    this.roadFilter.Q.value = 0.8;

    this.roadNoiseGain = this.ctx.createGain();
    this.roadNoiseGain.gain.value = 0.0;
    roadSrc.connect(this.roadFilter).connect(this.roadNoiseGain).connect(this.sfxBus);
    roadSrc.start();

    // 2. Aerodynamic Highway Wind Rush
    const windSrc = this.ctx.createBufferSource();
    windSrc.buffer = this.noiseBuffer;
    windSrc.loop = true;
    const windFilter = this.ctx.createBiquadFilter();
    windFilter.type = 'bandpass';
    windFilter.frequency.value = 780;
    windFilter.Q.value = 0.5;
    this.windGain = this.ctx.createGain();
    this.windGain.gain.value = 0.0;
    windSrc.connect(windFilter).connect(this.windGain).connect(this.sfxBus);
    windSrc.start();

    // 3. Tire Screech (High resonant bandpass)
    const screechSrc = this.ctx.createBufferSource();
    screechSrc.buffer = this.noiseBuffer;
    screechSrc.loop = true;
    const screechFilter = this.ctx.createBiquadFilter();
    screechFilter.type = 'bandpass';
    screechFilter.frequency.value = 1680;
    screechFilter.Q.value = 8.5;
    this.screechGain = this.ctx.createGain();
    this.screechGain.gain.value = 0.0;
    screechSrc.connect(screechFilter).connect(this.screechGain).connect(this.sfxBus);
    screechSrc.start();

    // 4. Brake Pad Friction Hiss
    const brakeSrc = this.ctx.createBufferSource();
    brakeSrc.buffer = this.noiseBuffer;
    brakeSrc.loop = true;
    const brakeFilter = this.ctx.createBiquadFilter();
    brakeFilter.type = 'highpass';
    brakeFilter.frequency.value = 1200;
    this.brakeGain = this.ctx.createGain();
    this.brakeGain.gain.value = 0.0;
    brakeSrc.connect(brakeFilter).connect(this.brakeGain).connect(this.sfxBus);
    brakeSrc.start();

    // 5. Shoulder Rumble Strip Thump
    this.rumbleOsc = this.ctx.createOscillator();
    this.rumbleOsc.type = 'triangle';
    this.rumbleOsc.frequency.value = 38;
    this.rumbleGain = this.ctx.createGain();
    this.rumbleGain.gain.value = 0.0;
    this.rumbleOsc.connect(this.rumbleGain).connect(this.sfxBus);
    this.rumbleOsc.start();
  }

  setupHornSynth() {
    this.hornGain = this.ctx.createGain();
    this.hornGain.gain.value = 0;

    const hornFilter = this.ctx.createBiquadFilter();
    hornFilter.type = 'lowpass';
    hornFilter.frequency.value = 1950;

    // Classic European dual-tone car horn (G#4 / C5 harmonic pair)
    this.hornOsc1 = this.ctx.createOscillator();
    this.hornOsc1.type = 'sawtooth';
    this.hornOsc1.frequency.value = 415;

    this.hornOsc2 = this.ctx.createOscillator();
    this.hornOsc2.type = 'sawtooth';
    this.hornOsc2.frequency.value = 523;

    this.hornOsc1.connect(hornFilter);
    this.hornOsc2.connect(hornFilter);
    hornFilter.connect(this.hornGain).connect(this.sfxBus);

    this.hornOsc1.start();
    this.hornOsc2.start();
  }

  setMasterVolume(v) {
    this.masterVolume = Math.max(0, Math.min(1, Number(v)));
    if (this.masterGain && this.ctx) {
      this.masterGain.gain.setTargetAtTime(this.muted ? 0 : this.masterVolume, this.ctx.currentTime, 0.04);
    }
  }

  setEngineVolume(v) {
    this.engineVolume = Math.max(0, Math.min(1, Number(v)));
    if (this.engineBus && this.ctx) {
      this.engineBus.gain.setTargetAtTime(this.engineVolume, this.ctx.currentTime, 0.04);
    }
  }

  setPaused(paused) {
    if (!this.ctx) return;
    if (paused && this.ctx.state === 'running') {
      this.ctx.suspend().catch(() => {});
    } else if (!paused && this.ctx.state === 'suspended') {
      this.ctx.resume().catch(() => {});
    }
  }

  setHorn(active) {
    if (!this.initialized || !this.hornGain) return;
    if (this.hornActive === active) return;
    this.hornActive = active;
    const now = this.ctx.currentTime;
    this.hornGain.gain.setTargetAtTime(active ? 0.24 : 0.0, now, active ? 0.015 : 0.03);
  }

  playSignalClick(isOn) {
    if (!this.initialized || !this.ctx) return;
    const now = this.ctx.currentTime;
    const osc = this.ctx.createOscillator();
    const gain = this.ctx.createGain();
    osc.type = 'triangle';
    osc.frequency.setValueAtTime(isOn ? 1180 : 880, now);
    osc.frequency.exponentialRampToValueAtTime(240, now + 0.025);

    gain.gain.setValueAtTime(0.14, now);
    gain.gain.exponentialRampToValueAtTime(0.001, now + 0.028);

    osc.connect(gain).connect(this.sfxBus);
    osc.start(now);
    osc.stop(now + 0.03);
  }

  playCollision(intensity = 0.6, isBarrier = false) {
    if (!this.initialized || !this.ctx) return;
    const now = this.ctx.currentTime;
    const power = Math.max(0.2, Math.min(1, intensity));

    // Low sub impact punch
    const thudOsc = this.ctx.createOscillator();
    const thudGain = this.ctx.createGain();
    thudOsc.type = 'sine';
    thudOsc.frequency.setValueAtTime(isBarrier ? 135 : 105, now);
    thudOsc.frequency.exponentialRampToValueAtTime(28, now + 0.26);
    thudGain.gain.setValueAtTime(0.55 * power, now);
    thudGain.gain.exponentialRampToValueAtTime(0.001, now + 0.28);
    thudOsc.connect(thudGain).connect(this.sfxBus);
    thudOsc.start(now);
    thudOsc.stop(now + 0.3);

    // Metallic crunch noise burst
    const crunch = this.ctx.createBufferSource();
    crunch.buffer = this.noiseBuffer;
    const filter = this.ctx.createBiquadFilter();
    filter.type = 'bandpass';
    filter.frequency.value = isBarrier ? 1150 : 680;
    filter.Q.value = 1.4;
    const crunchGain = this.ctx.createGain();
    crunchGain.gain.setValueAtTime(0.42 * power, now);
    crunchGain.gain.exponentialRampToValueAtTime(0.001, now + 0.22 + power * 0.16);
    crunch.connect(filter).connect(crunchGain).connect(this.sfxBus);
    crunch.start(now);
    crunch.stop(now + 0.42);
  }

  update(physics) {
    if (!this.initialized || !this.ctx) return;
    const now = this.ctx.currentTime;
    const speedKmh = physics.getSpeedKmh();
    const rpm = physics.rpm;

    // 1. Engine pitch & filter cutoff linked to RPM + throttle load
    const baseFreq = 26 + (rpm / 6800) * 142;
    this.engOsc1.frequency.setTargetAtTime(baseFreq, now, 0.04);
    this.engOsc2.frequency.setTargetAtTime(baseFreq * 1.98, now, 0.04);
    this.engSub.frequency.setTargetAtTime(baseFreq * 0.5, now, 0.05);

    // Open lowpass filter on throttle; tighter muffled tone on coasting/decel
    const cutoff = 180 + (rpm / 7000) * 620 + physics.throttle * 520;
    this.engFilter.frequency.setTargetAtTime(cutoff, now, 0.05);

    const engLevel = 0.09 + physics.throttle * 0.12 + (rpm / 7000) * 0.07;
    this.engGain.gain.setTargetAtTime(engLevel, now, 0.05);

    // 2. Tire / Asphalt road noise
    const speedNorm = Math.min(1, speedKmh / 180);
    this.roadFilter.frequency.setTargetAtTime(220 + speedNorm * 620, now, 0.08);
    this.roadNoiseGain.gain.setTargetAtTime(speedNorm * 0.16, now, 0.08);

    // 3. Ambient highway wind (audible above 75 km/h)
    const windLevel = Math.max(0, (speedKmh - 70) / 140) * 0.11;
    this.windGain.gain.setTargetAtTime(windLevel, now, 0.1);

    // 4. Tire screech on high lateral G / hard braking
    const screechLevel = physics.slipRatio > 0.14 ? Math.min(0.18, (physics.slipRatio - 0.14) * 0.24) : 0;
    this.screechGain.gain.setTargetAtTime(screechLevel, now, 0.04);

    // 5. Brake pad sound
    const brakeLevel = physics.brake > 0.25 && speedKmh > 12 ? physics.brake * 0.065 : 0;
    this.brakeGain.gain.setTargetAtTime(brakeLevel, now, 0.04);

    // 6. Shoulder rumble strip rhythmic vibration sound
    const rumbleLevel = physics.onRumbleStrip ? Math.min(0.18, speedNorm * 0.24) : 0;
    this.rumbleOsc.frequency.setTargetAtTime(28 + speedNorm * 34, now, 0.04);
    this.rumbleGain.gain.setTargetAtTime(rumbleLevel, now, 0.03);
  }

  dispose() {
    if (this.ctx) {
      this.ctx.close().catch(() => {});
      this.ctx = null;
    }
    this.initialized = false;
  }
}
