import { DEFAULT_KEYBINDINGS } from '../game/Config.js';

export class InputManager {
  constructor(callbacks = {}) {
    this.callbacks = callbacks;
    this.keybindings = { ...DEFAULT_KEYBINDINGS };
    this.pressedCodes = new Set();

    // Touch states
    this.touchGas = false;
    this.touchBrake = false;
    this.touchHandbrake = false;
    this.touchHorn = false;
    this.touchSteerLeft = false;
    this.touchSteerRight = false;
    this.touchWheelActive = false;
    this.touchWheelValue = 0; // [-1..1]
    this.touchWheelPointerId = null;
    this.touchWheelCenter = { x: 0, y: 0 };
    this.touchWheelPrevAngle = 0;
    this.touchWheelAccumRad = 0;

    // Detected hardware
    this.isTouchDevice =
      'ontouchstart' in window || navigator.maxTouchPoints > 0 || window.matchMedia('(pointer: coarse)').matches;
    this.controlMode = 'auto';

    // DOM Elements
    this.touchControlsEl = document.getElementById('touch-controls');
    this.wheelZoneEl = document.getElementById('touch-wheel-zone');
    this.wheelVisualEl = document.getElementById('touch-wheel-visual');
    this.buttonsZoneEl = document.getElementById('touch-buttons-zone');

    this.bindKeyboard();
    this.bindTouchControls();
    this.bindVehicleStripButtons();
  }

  setKeybindings(customMap) {
    this.keybindings = { ...DEFAULT_KEYBINDINGS, ...customMap };
  }

  setControlMode(mode) {
    this.controlMode = mode;
    let showTouch = false;
    let useButtons = false;

    if (mode === 'auto') {
      showTouch = this.isTouchDevice;
      useButtons = false;
    } else if (mode === 'keyboard') {
      showTouch = false;
    } else if (mode === 'touch-wheel') {
      showTouch = true;
      useButtons = false;
    } else if (mode === 'touch-buttons') {
      showTouch = true;
      useButtons = true;
    }

    if (this.touchControlsEl) {
      this.touchControlsEl.classList.toggle('hidden', !showTouch);
    }
    if (this.wheelZoneEl && this.buttonsZoneEl) {
      this.wheelZoneEl.classList.toggle('hidden', useButtons);
      this.buttonsZoneEl.classList.toggle('hidden', !useButtons);
    }
  }

  matchesAction(action, code) {
    const list = this.keybindings[action];
    return Array.isArray(list) && list.includes(code);
  }

  isActionHeld(action) {
    const list = this.keybindings[action];
    if (!Array.isArray(list)) return false;
    for (const code of list) {
      if (this.pressedCodes.has(code)) return true;
    }
    return false;
  }

  bindKeyboard() {
    window.addEventListener('keydown', (e) => {
      if (e.repeat) return;
      const code = e.code;

      if (
        code === 'Space' ||
        code === 'ArrowUp' ||
        code === 'ArrowDown' ||
        code === 'ArrowLeft' ||
        code === 'ArrowRight'
      ) {
        e.preventDefault();
      }

      this.pressedCodes.add(code);

      if (this.matchesAction('signalLeft', code)) this.callbacks.onToggleSignalLeft?.();
      else if (this.matchesAction('signalRight', code)) this.callbacks.onToggleSignalRight?.();
      else if (this.matchesAction('hazard', code)) this.callbacks.onToggleHazard?.();
      else if (this.matchesAction('headlights', code)) this.callbacks.onCycleHeadlights?.();
      else if (this.matchesAction('wipers', code)) this.callbacks.onCycleWipers?.();
      else if (this.matchesAction('pause', code)) this.callbacks.onTogglePause?.();
    });

    window.addEventListener('keyup', (e) => {
      this.pressedCodes.delete(e.code);
    });

    window.addEventListener('blur', () => {
      this.pressedCodes.clear();
      this.touchGas = false;
      this.touchBrake = false;
      this.touchSteerLeft = false;
      this.touchSteerRight = false;
      this.touchHorn = false;
      this.touchHandbrake = false;
      this.touchWheelActive = false;
      this.touchWheelValue = 0;
    });
  }

  bindHoldButton(el, onStateChange) {
    if (!el) return;
    let activePointer = null;

    const release = () => {
      activePointer = null;
      el.classList.remove('pressed');
      onStateChange(false);
    };

    el.addEventListener('pointerdown', (e) => {
      e.preventDefault();
      activePointer = e.pointerId;
      try {
        el.setPointerCapture(e.pointerId);
      } catch {
        // Ignore capture errors on older browsers
      }
      el.classList.add('pressed');
      onStateChange(true);
    });

    el.addEventListener('pointerup', (e) => {
      if (e.pointerId === activePointer) release();
    });
    el.addEventListener('pointercancel', (e) => {
      if (e.pointerId === activePointer) release();
    });
    el.addEventListener('lostpointercapture', () => {
      if (activePointer !== null) release();
    });
  }

  bindTouchControls() {
    this.bindHoldButton(document.getElementById('touch-gas'), (v) => (this.touchGas = v));
    this.bindHoldButton(document.getElementById('touch-brake'), (v) => (this.touchBrake = v));
    this.bindHoldButton(document.getElementById('touch-steer-left'), (v) => (this.touchSteerLeft = v));
    this.bindHoldButton(document.getElementById('touch-steer-right'), (v) => (this.touchSteerRight = v));

    // Interactive Touch Steering Wheel with pointer capture (sliding finger outside never drops control!)
    if (this.wheelZoneEl) {
      const maxTurnRad = Math.PI * 0.72; // ~130 deg twist for full lock

      this.wheelZoneEl.addEventListener('pointerdown', (e) => {
        e.preventDefault();
        if (this.touchWheelPointerId !== null) return;
        this.touchWheelPointerId = e.pointerId;
        try {
          this.wheelZoneEl.setPointerCapture(e.pointerId);
        } catch {
          // Ignore
        }
        const rect = this.wheelZoneEl.getBoundingClientRect();
        this.touchWheelCenter.x = rect.left + rect.width * 0.5;
        this.touchWheelCenter.y = rect.top + rect.height * 0.5;
        this.touchWheelPrevAngle = Math.atan2(
          e.clientY - this.touchWheelCenter.y,
          e.clientX - this.touchWheelCenter.x
        );
        this.touchWheelActive = true;
      });

      this.wheelZoneEl.addEventListener('pointermove', (e) => {
        if (e.pointerId !== this.touchWheelPointerId || !this.touchWheelActive) return;
        e.preventDefault();
        const dx = e.clientX - this.touchWheelCenter.x;
        const dy = e.clientY - this.touchWheelCenter.y;

        // Support both circular twist AND intuitive horizontal drag for easy one-thumb control
        if (Math.hypot(dx, dy) > 16) {
          const angle = Math.atan2(dy, dx);
          let delta = angle - this.touchWheelPrevAngle;
          if (delta > Math.PI) delta -= Math.PI * 2;
          if (delta < -Math.PI) delta += Math.PI * 2;
          this.touchWheelPrevAngle = angle;

          this.touchWheelAccumRad = Math.max(
            -maxTurnRad,
            Math.min(maxTurnRad, this.touchWheelAccumRad + delta)
          );
          this.touchWheelValue = this.touchWheelAccumRad / maxTurnRad;
        }
      });

      const endWheel = (e) => {
        if (e.pointerId !== this.touchWheelPointerId) return;
        this.touchWheelPointerId = null;
        this.touchWheelActive = false;
        this.touchWheelAccumRad = 0;
        this.touchWheelValue = 0;
      };

      this.wheelZoneEl.addEventListener('pointerup', endWheel);
      this.wheelZoneEl.addEventListener('pointercancel', endWheel);
      this.wheelZoneEl.addEventListener('lostpointercapture', () => {
        this.touchWheelPointerId = null;
        this.touchWheelActive = false;
        this.touchWheelAccumRad = 0;
        this.touchWheelValue = 0;
      });
    }
  }

  bindVehicleStripButtons() {
    const bindClick = (id, fn) => {
      const el = document.getElementById(id);
      if (el) el.addEventListener('click', () => fn?.());
    };

    bindClick('ctrl-signal-left', () => this.callbacks.onToggleSignalLeft?.());
    bindClick('ctrl-signal-right', () => this.callbacks.onToggleSignalRight?.());
    bindClick('ctrl-hazard', () => this.callbacks.onToggleHazard?.());
    bindClick('ctrl-headlights', () => this.callbacks.onCycleHeadlights?.());
    bindClick('ctrl-wipers', () => this.callbacks.onCycleWipers?.());

    this.bindHoldButton(document.getElementById('ctrl-horn'), (v) => (this.touchHorn = v));
    this.bindHoldButton(document.getElementById('ctrl-handbrake'), (v) => (this.touchHandbrake = v));
  }

  pollGamepad() {
    const pads = navigator.getGamepads ? navigator.getGamepads() : [];
    const pad = pads && pads[0];
    if (!pad) return null;

    const deadzone = (val, dz = 0.12) => (Math.abs(val) < dz ? 0 : (val - Math.sign(val) * dz) / (1 - dz));
    const steer = deadzone(pad.axes[0] || 0);
    const gas = pad.buttons[7] ? pad.buttons[7].value : 0; // RT
    const brake = pad.buttons[6] ? pad.buttons[6].value : 0; // LT
    const handbrake = Boolean(pad.buttons[0]?.pressed || pad.buttons[1]?.pressed);
    const horn = Boolean(pad.buttons[2]?.pressed);
    return { steer, gas, brake, handbrake, horn };
  }

  /**
   * Returns unified normalized control state across Keyboard, Touch, and Gamepad.
   */
  getControlState(visualSteerNorm = 0) {
    const gp = this.pollGamepad();

    let throttle = this.isActionHeld('gas') || this.touchGas ? 1 : 0;
    let brake = this.isActionHeld('brake') || this.touchBrake ? 1 : 0;
    let handbrake = this.isActionHeld('handbrake') || this.touchHandbrake;
    let horn = this.isActionHeld('horn') || this.touchHorn;

    let steer = 0;
    if (this.isActionHeld('steerLeft') || this.touchSteerLeft) steer -= 1;
    if (this.isActionHeld('steerRight') || this.touchSteerRight) steer += 1;

    if (this.touchWheelActive) {
      steer = this.touchWheelValue;
    }

    if (gp) {
      if (Math.abs(gp.steer) > Math.abs(steer)) steer = gp.steer;
      throttle = Math.max(throttle, gp.gas);
      brake = Math.max(brake, gp.brake);
      handbrake = handbrake || gp.handbrake;
      horn = horn || gp.horn;
    }

    // Rotate on-screen touch steering wheel smoothly to match real vehicle steering
    if (this.wheelVisualEl) {
      const deg = visualSteerNorm * 130;
      this.wheelVisualEl.style.transform = `rotate(${deg.toFixed(1)}deg)`;
    }

    return { throttle, brake, steer, handbrake, horn };
  }
}
