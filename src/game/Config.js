export const HIGHWAY_CONFIG = {
  laneWidth: 3.6,
  laneCount: 3,
  // Left lane = -3.6, Center lane = 0.0, Right lane = +3.6
  laneCenters: [-3.6, 0.0, 3.6],
  roadHalfWidth: 7.4,
  leftShoulderX: -5.4,
  rightShoulderX: 5.4,
  leftBarrierX: -6.9,
  rightBarrierX: 8.1,
  // Safe lateral limits for player center (considering car half-width ~0.95m)
  minDriveX: -5.85,
  maxDriveX: 7.05,
  segmentLength: 60,
  segmentCount: 14,
  behindSegments: 3,
};

export const PLAYER_CAR_SPEC = {
  length: 4.55,
  width: 1.9,
  height: 1.44,
  mass: 1420, // kg
  maxEngineForce: 7600, // N
  maxBrakeForce: 14500, // N
  handbrakeForce: 9500, // N
  dragCoeff: 0.31,
  frontalArea: 2.25,
  airDensity: 1.225,
  rollingResistance: 0.015,
  maxSpeedKmh: 225,
  wheelbase: 2.72,
  maxSteerAngleRad: 0.34,
  gearRatios: [3.45, 2.15, 1.48, 1.12, 0.88, 0.72],
  finalDrive: 3.55,
  wheelRadius: 0.33,
  idleRpm: 820,
  redlineRpm: 6800,
  maxRpm: 7400,
  fuelCapacityLiters: 55,
};

export const DEFAULT_KEYBINDINGS = {
  gas: ['KeyW', 'ArrowUp'],
  brake: ['KeyS', 'ArrowDown'],
  steerLeft: ['KeyA', 'ArrowLeft'],
  steerRight: ['KeyD', 'ArrowRight'],
  signalLeft: ['KeyQ'],
  signalRight: ['KeyE'],
  hazard: ['KeyH'],
  headlights: ['KeyL'],
  horn: ['KeyK'],
  wipers: ['KeyR'],
  handbrake: ['Space'],
  pause: ['Escape', 'KeyP'],
};

export const GRAPHICS_PRESETS = {
  low: {
    pixelRatioMax: 1.0,
    shadows: false,
    shadowMapSize: 512,
    fogNear: 120,
    fogFar: 360,
    trafficMaxCount: 11,
    antialias: false,
  },
  medium: {
    pixelRatioMax: 1.5,
    shadows: true,
    shadowMapSize: 1024,
    fogNear: 150,
    fogFar: 460,
    trafficMaxCount: 16,
    antialias: true,
  },
  high: {
    pixelRatioMax: 2.0,
    shadows: true,
    shadowMapSize: 2048,
    fogNear: 180,
    fogFar: 560,
    trafficMaxCount: 20,
    antialias: true,
  },
};

export const MIRROR_PRESETS = {
  low: { width: 128, height: 64, updateInterval: 3 },
  medium: { width: 256, height: 128, updateInterval: 2 },
  high: { width: 512, height: 256, updateInterval: 1 },
};

export const LIGHTING_THEMES = {
  day: {
    skyTop: 0x2e6fd1,
    skyHorizon: 0xb7d9f6,
    fogColor: 0xbad7f0,
    sunColor: 0xfff6e5,
    sunIntensity: 2.35,
    sunPos: [95, 130, -140],
    ambientColor: 0x9bbce6,
    ambientIntensity: 0.72,
    hemiSky: 0x9fd0ff,
    hemiGround: 0x3b424c,
    hemiIntensity: 0.75,
    exposure: 1.08,
    lampGlow: 0.15,
  },
  sunset: {
    skyTop: 0x24345c,
    skyHorizon: 0xf49354,
    fogColor: 0xd98f68,
    sunColor: 0xffa65c,
    sunIntensity: 2.1,
    sunPos: [-130, 38, -210],
    ambientColor: 0x80607a,
    ambientIntensity: 0.52,
    hemiSky: 0xffb382,
    hemiGround: 0x2a2433,
    hemiIntensity: 0.58,
    exposure: 1.02,
    lampGlow: 0.75,
  },
  night: {
    skyTop: 0x050914,
    skyHorizon: 0x132038,
    fogColor: 0x0e1729,
    sunColor: 0x8ab4f8,
    sunIntensity: 0.42,
    sunPos: [70, 95, -130],
    ambientColor: 0x22304d,
    ambientIntensity: 0.34,
    hemiSky: 0x25385e,
    hemiGround: 0x10131a,
    hemiIntensity: 0.36,
    exposure: 0.96,
    lampGlow: 2.2,
  },
};
