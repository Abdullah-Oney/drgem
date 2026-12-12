export class SettingsModal {
  constructor(settingsManager, callbacks = {}) {
    this.settings = settingsManager;
    this.callbacks = callbacks;
    this.isOpen = false;

    this.modalEl = document.getElementById('settings-modal');
    this.controls = {
      graphics: document.getElementById('set-graphics'),
      mirrorQuality: document.getElementById('set-mirror-quality'),
      lighting: document.getElementById('set-lighting'),
      fov: document.getElementById('set-fov'),
      showFps: document.getElementById('set-show-fps'),
      controlType: document.getElementById('set-control-type'),
      steerSens: document.getElementById('set-steer-sens'),
      steerReturn: document.getElementById('set-steer-return'),
      gasSens: document.getElementById('set-gas-sens'),
      brakeSens: document.getElementById('set-brake-sens'),
      masterVol: document.getElementById('set-master-vol'),
      engineVol: document.getElementById('set-engine-vol'),
    };

    this.labels = {
      fov: document.getElementById('val-fov'),
      steerSens: document.getElementById('val-steer-sens'),
      steerReturn: document.getElementById('val-steer-return'),
      gasSens: document.getElementById('val-gas-sens'),
      brakeSens: document.getElementById('val-brake-sens'),
      masterVol: document.getElementById('val-master-vol'),
      engineVol: document.getElementById('val-engine-vol'),
    };

    this.bindEvents();
    this.syncFromManager();
  }

  bindEvents() {
    document.getElementById('btn-settings')?.addEventListener('click', () => this.toggle());
    document.getElementById('btn-close-settings')?.addEventListener('click', () => this.close());
    document.getElementById('btn-resume-game')?.addEventListener('click', () => this.close());
    document.getElementById('btn-reset-settings')?.addEventListener('click', () => {
      this.settings.reset();
      this.syncFromManager();
    });
    document.getElementById('set-fullscreen-btn')?.addEventListener('click', () => {
      this.callbacks.onToggleFullscreen?.();
    });

    this.controls.graphics?.addEventListener('change', (e) =>
      this.settings.set('graphicsQuality', e.target.value)
    );
    this.controls.mirrorQuality?.addEventListener('change', (e) =>
      this.settings.set('mirrorQuality', e.target.value)
    );
    this.controls.lighting?.addEventListener('change', (e) =>
      this.settings.set('lightingMode', e.target.value)
    );
    this.controls.fov?.addEventListener('input', (e) => {
      const val = Number(e.target.value);
      this.settings.set('fov', val);
      if (this.labels.fov) this.labels.fov.textContent = `${val}°`;
    });
    this.controls.showFps?.addEventListener('change', (e) =>
      this.settings.set('showFps', e.target.checked)
    );
    this.controls.controlType?.addEventListener('change', (e) =>
      this.settings.set('controlType', e.target.value)
    );

    const bindRange = (el, key, labelEl, formatter) => {
      el?.addEventListener('input', (e) => {
        const val = Number(e.target.value);
        this.settings.set(key, val);
        if (labelEl) labelEl.textContent = formatter(val);
      });
    };

    bindRange(this.controls.steerSens, 'steeringSensitivity', this.labels.steerSens, (v) => v.toFixed(2));
    bindRange(this.controls.steerReturn, 'steeringReturnSpeed', this.labels.steerReturn, (v) => v.toFixed(2));
    bindRange(this.controls.gasSens, 'gasSensitivity', this.labels.gasSens, (v) => v.toFixed(2));
    bindRange(this.controls.brakeSens, 'brakeSensitivity', this.labels.brakeSens, (v) => v.toFixed(2));
    bindRange(this.controls.masterVol, 'masterVolume', this.labels.masterVol, (v) => `${Math.round(v * 100)}%`);
    bindRange(this.controls.engineVol, 'engineVolume', this.labels.engineVol, (v) => `${Math.round(v * 100)}%`);
  }

  syncFromManager() {
    const s = this.settings.getAll();
    if (this.controls.graphics) this.controls.graphics.value = s.graphicsQuality;
    if (this.controls.mirrorQuality) this.controls.mirrorQuality.value = s.mirrorQuality;
    if (this.controls.lighting) this.controls.lighting.value = s.lightingMode;
    if (this.controls.fov) this.controls.fov.value = String(s.fov);
    if (this.labels.fov) this.labels.fov.textContent = `${s.fov}°`;
    if (this.controls.showFps) this.controls.showFps.checked = Boolean(s.showFps);
    if (this.controls.controlType) this.controls.controlType.value = s.controlType;

    if (this.controls.steerSens) this.controls.steerSens.value = String(s.steeringSensitivity);
    if (this.labels.steerSens) this.labels.steerSens.textContent = s.steeringSensitivity.toFixed(2);
    if (this.controls.steerReturn) this.controls.steerReturn.value = String(s.steeringReturnSpeed);
    if (this.labels.steerReturn) this.labels.steerReturn.textContent = s.steeringReturnSpeed.toFixed(2);
    if (this.controls.gasSens) this.controls.gasSens.value = String(s.gasSensitivity);
    if (this.labels.gasSens) this.labels.gasSens.textContent = s.gasSensitivity.toFixed(2);
    if (this.controls.brakeSens) this.controls.brakeSens.value = String(s.brakeSensitivity);
    if (this.labels.brakeSens) this.labels.brakeSens.textContent = s.brakeSensitivity.toFixed(2);

    if (this.controls.masterVol) this.controls.masterVol.value = String(s.masterVolume);
    if (this.labels.masterVol) this.labels.masterVol.textContent = `${Math.round(s.masterVolume * 100)}%`;
    if (this.controls.engineVol) this.controls.engineVol.value = String(s.engineVolume);
    if (this.labels.engineVol) this.labels.engineVol.textContent = `${Math.round(s.engineVolume * 100)}%`;
  }

  open() {
    if (this.isOpen) return;
    this.isOpen = true;
    this.syncFromManager();
    this.modalEl?.classList.remove('hidden');
    this.callbacks.onOpen?.();
  }

  close() {
    if (!this.isOpen) return;
    this.isOpen = false;
    this.modalEl?.classList.add('hidden');
    this.callbacks.onClose?.();
  }

  toggle() {
    if (this.isOpen) this.close();
    else this.open();
  }
}
