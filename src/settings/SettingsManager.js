const STORAGE_KEY = 'highway_drive_pro_settings_v1';

export const DEFAULT_SETTINGS = {
  graphicsQuality: 'medium',
  mirrorQuality: 'medium',
  lightingMode: 'day',
  fov: 68,
  showFps: false,
  controlType: 'auto',
  steeringSensitivity: 1.0,
  steeringReturnSpeed: 1.0,
  gasSensitivity: 1.0,
  brakeSensitivity: 1.0,
  masterVolume: 0.8,
  engineVolume: 0.75,
};

export class SettingsManager {
  constructor() {
    this.settings = { ...DEFAULT_SETTINGS };
    this.listeners = new Set();
    this.load();
  }

  load() {
    try {
      const raw = window.localStorage.getItem(STORAGE_KEY);
      if (raw) {
        const parsed = JSON.parse(raw);
        this.settings = { ...DEFAULT_SETTINGS, ...parsed };
      } else {
        // Smart default for mobile hardware
        const isMobile = /Android|iPhone|iPad|iPod/i.test(navigator.userAgent);
        if (isMobile) {
          this.settings.graphicsQuality = 'medium';
          this.settings.mirrorQuality = 'low';
        }
      }
    } catch {
      this.settings = { ...DEFAULT_SETTINGS };
    }
  }

  save() {
    try {
      window.localStorage.setItem(STORAGE_KEY, JSON.stringify(this.settings));
    } catch {
      // Ignore storage quota / privacy mode errors
    }
  }

  get(key) {
    return this.settings[key];
  }

  getAll() {
    return { ...this.settings };
  }

  set(key, value) {
    if (!(key in DEFAULT_SETTINGS)) return;
    if (this.settings[key] === value) return;
    this.settings[key] = value;
    this.save();
    this.emit(key, value);
  }

  reset() {
    this.settings = { ...DEFAULT_SETTINGS };
    this.save();
    for (const key of Object.keys(DEFAULT_SETTINGS)) {
      this.emit(key, this.settings[key]);
    }
  }

  subscribe(callback) {
    this.listeners.add(callback);
    return () => this.listeners.delete(callback);
  }

  emit(changedKey, value) {
    for (const cb of this.listeners) {
      cb(changedKey, value, this.settings);
    }
  }
}
