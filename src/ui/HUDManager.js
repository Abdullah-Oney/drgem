export class HUDManager {
  constructor() {
    this.hudEl = document.getElementById('hud');
    this.speedEl = document.getElementById('hud-speed');
    this.gearEl = document.getElementById('hud-gear');
    this.distanceEl = document.getElementById('hud-distance');
    this.damageFillEl = document.getElementById('hud-damage-fill');
    this.damageTextEl = document.getElementById('hud-damage-text');
    this.damageFlashEl = document.getElementById('damage-flash');

    this.missionTagEl = document.getElementById('mission-tag');
    this.missionScoreEl = document.getElementById('mission-score');
    this.missionTitleEl = document.getElementById('mission-title');
    this.missionFillEl = document.getElementById('mission-progress-fill');
    this.missionDetailEl = document.getElementById('mission-detail');

    this.fpsEl = document.getElementById('fps-counter');
    this.toastContainer = document.getElementById('toast-container');
    this.wreckOverlay = document.getElementById('wreck-overlay');
    this.wreckStatsEl = document.getElementById('wreck-stats');

    this.btnSignalLeft = document.getElementById('ctrl-signal-left');
    this.btnSignalRight = document.getElementById('ctrl-signal-right');
    this.btnHazard = document.getElementById('ctrl-hazard');
    this.btnHeadlights = document.getElementById('ctrl-headlights');
    this.btnWipers = document.getElementById('ctrl-wipers');
    this.btnHandbrake = document.getElementById('ctrl-handbrake');

    this.orientationHintEl = document.getElementById('orientation-hint');
    this.orientationDismissed = false;
    const dismissBtn = document.getElementById('btn-dismiss-orientation');
    if (dismissBtn) {
      dismissBtn.addEventListener('click', () => {
        this.orientationDismissed = true;
        this.orientationHintEl?.classList.add('hidden');
      });
    }

    this.flashTimer = 0;
  }

  show() {
    this.hudEl?.classList.remove('hidden');
    this.checkOrientation();
  }

  checkOrientation() {
    if (!this.orientationHintEl || this.orientationDismissed) return;
    const isSmallScreen = Math.min(window.innerWidth, window.innerHeight) < 620;
    const isPortrait = window.innerHeight > window.innerWidth;
    this.orientationHintEl.classList.toggle('hidden', !(isSmallScreen && isPortrait));
  }

  setFpsVisible(visible) {
    this.fpsEl?.classList.toggle('hidden', !visible);
  }

  updateFps(fps) {
    if (this.fpsEl && !this.fpsEl.classList.contains('hidden')) {
      this.fpsEl.textContent = `${Math.round(fps)} FPS`;
    }
  }

  triggerDamageFlash(intensity = 0.7) {
    if (!this.damageFlashEl) return;
    this.damageFlashEl.style.opacity = String(Math.min(1, 0.35 + intensity * 0.65));
    this.flashTimer = 0.24;
  }

  showToast(text, variant = 'info') {
    if (!this.toastContainer) return;
    const el = document.createElement('div');
    el.className = `toast ${variant}`;
    el.textContent = text;
    this.toastContainer.appendChild(el);
    window.setTimeout(() => {
      el.style.opacity = '0';
      el.style.transition = 'opacity 0.25s ease';
      window.setTimeout(() => el.remove(), 260);
    }, 2400);
  }

  update(dt, physics, playerCar, signalState, missionState) {
    if (this.flashTimer > 0) {
      this.flashTimer -= dt;
      if (this.flashTimer <= 0 && this.damageFlashEl) {
        this.damageFlashEl.style.opacity = '0';
      }
    }

    if (this.speedEl) this.speedEl.textContent = String(Math.round(physics.getSpeedKmh()));
    if (this.gearEl) this.gearEl.textContent = physics.getGearLabel();
    if (this.distanceEl) this.distanceEl.textContent = (physics.tripDistanceMeters / 1000).toFixed(1);

    const dmg = Math.round(physics.damage);
    if (this.damageFillEl) {
      this.damageFillEl.style.width = `${dmg}%`;
      this.damageFillEl.style.background =
        dmg > 70 ? '#ef4444' : dmg > 35 ? '#f59e0b' : '#10b981';
    }
    if (this.damageTextEl) this.damageTextEl.textContent = `${dmg}%`;

    // Mission HUD
    if (missionState) {
      if (this.missionTagEl) this.missionTagEl.textContent = missionState.indexLabel;
      if (this.missionScoreEl) this.missionScoreEl.textContent = `${missionState.score} Puan`;
      if (this.missionTitleEl) this.missionTitleEl.textContent = missionState.title;
      if (this.missionFillEl) this.missionFillEl.style.width = `${missionState.progressPercent.toFixed(1)}%`;
      if (this.missionDetailEl) this.missionDetailEl.textContent = missionState.detail;
    }

    // Active states on vehicle control strip
    this.btnSignalLeft?.classList.toggle('active-green', signalState.leftActive);
    this.btnSignalRight?.classList.toggle('active-green', signalState.rightActive);
    this.btnHazard?.classList.toggle('active-amber', signalState.hazardActive);

    if (this.btnHeadlights) {
      this.btnHeadlights.classList.toggle('active-green', playerCar.headlightMode === 1);
      this.btnHeadlights.classList.toggle('active-blue', playerCar.headlightMode === 2);
    }
    if (this.btnWipers) {
      this.btnWipers.classList.toggle('active-blue', playerCar.wiperMode > 0);
    }
    if (this.btnHandbrake) {
      this.btnHandbrake.classList.toggle('active-red', physics.handbrake > 0.5);
    }

    // Wreck overlay
    if (this.wreckOverlay) {
      this.wreckOverlay.classList.toggle('hidden', !physics.isWrecked);
      if (physics.isWrecked && this.wreckStatsEl) {
        this.wreckStatsEl.textContent = `Mesafe: ${(physics.tripDistanceMeters / 1000).toFixed(2)} km • Puan: ${missionState.score}`;
      }
    }
  }
}
