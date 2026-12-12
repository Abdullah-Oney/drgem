import * as THREE from 'three';
import { GRAPHICS_PRESETS, LIGHTING_THEMES } from './Config.js';
import { ProceduralTextures } from '../assets/ProceduralTextures.js';
import { HighwayManager } from '../road/HighwayManager.js';
import { PlayerCar } from '../vehicle/PlayerCar.js';
import { DriverCamera } from '../camera/DriverCamera.js';
import { MirrorSystem } from '../mirrors/MirrorSystem.js';
import { TrafficManager } from '../traffic/TrafficManager.js';
import { VehiclePhysics } from '../physics/VehiclePhysics.js';
import { CollisionSystem } from '../physics/CollisionSystem.js';
import { AudioManager } from '../audio/AudioManager.js';
import { InputManager } from '../controls/InputManager.js';
import { MissionManager } from '../missions/MissionManager.js';
import { SettingsManager } from '../settings/SettingsManager.js';
import { HUDManager } from '../ui/HUDManager.js';
import { SettingsModal } from '../ui/SettingsModal.js';

export class GameEngine {
  constructor(canvas) {
    this.canvas = canvas;
    this.started = false;
    this.paused = false;
    this.rafId = null;
    this.lastTimestamp = 0;

    // FPS tracking
    this.fpsAccumTime = 0;
    this.fpsFrames = 0;
    this.currentFps = 60;

    // Core managers
    this.settings = new SettingsManager();
    this.physics = new VehiclePhysics();
    this.collisions = new CollisionSystem();
    this.hud = new HUDManager();
    this.audio = new AudioManager(
      this.settings.get('masterVolume'),
      this.settings.get('engineVolume')
    );

    this.missions = new MissionManager((completedMission) => {
      this.hud.showToast(`Görev Tamamlandı: ${completedMission.title} (+${completedMission.reward} Puan)`, 'success');
    });

    // Three.js scene objects
    this.renderer = null;
    this.scene = null;
    this.textures = null;
    this.envRenderTarget = null;
    this.sunLight = null;
    this.ambientLight = null;
    this.hemiLight = null;

    this.highway = null;
    this.playerCar = null;
    this.driverCamera = null;
    this.mirrors = null;
    this.traffic = null;
    this.input = null;
    this.settingsModal = null;
  }

  async initialize(onProgress) {
    onProgress?.(15, 'WebGL motoru ve ışıklandırma hazırlanıyor...');
    this.setupRendererAndScene();

    onProgress?.(35, 'PBR asfalt, deri ve tabela dokuları üretiliyor...');
    this.textures = new ProceduralTextures();

    onProgress?.(55, 'Üç şeritli otoyol ve çevre inşa ediliyor...');
    this.highway = new HighwayManager(this.scene, this.textures);

    onProgress?.(72, 'Kokpit, gösterge paneli ve dikiz aynaları bağlanıyor...');
    this.playerCar = new PlayerCar(this.textures);
    this.scene.add(this.playerCar.root);

    this.driverCamera = new DriverCamera(
      this.settings.get('fov'),
      window.innerWidth / window.innerHeight
    );
    this.driverCamera.attachTo(this.playerCar.chassisGroup);

    this.mirrors = new MirrorSystem(
      this.renderer,
      this.scene,
      this.playerCar,
      this.settings.get('mirrorQuality')
    );

    onProgress?.(88, 'Trafik yapay zekâsı ve kontroller başlatılıyor...');
    const gfxPreset = GRAPHICS_PRESETS[this.settings.get('graphicsQuality')] || GRAPHICS_PRESETS.medium;
    this.traffic = new TrafficManager(this.scene, this.textures, gfxPreset.trafficMaxCount);
    this.traffic.reset(this.physics.z);

    this.setupControlsAndUI();
    this.applyAllSettings();

    // Render an initial live preview frame behind the start overlay
    this.playerCar.update(0.016, this.physics, this.settings.get('lightingMode'));
    this.highway.update(this.physics.z, this.settings.get('lightingMode'));
    this.driverCamera.update(0.016, this.physics);
    this.mirrors.render();
    this.renderer.render(this.scene, this.driverCamera.camera);

    onProgress?.(100, 'Hazır! Sürüşe başlayabilirsiniz.');
  }

  setupRendererAndScene() {
    this.renderer = new THREE.WebGLRenderer({
      canvas: this.canvas,
      antialias: true,
      powerPreference: 'high-performance',
    });
    this.renderer.outputColorSpace = THREE.SRGBColorSpace;
    this.renderer.toneMapping = THREE.ACESFilmicToneMapping;
    this.renderer.toneMappingExposure = 1.05;
    this.renderer.setSize(window.innerWidth, window.innerHeight, false);

    this.scene = new THREE.Scene();
    this.scene.fog = new THREE.Fog(0xbad7f0, 150, 460);

    // Directional Sunlight (follows player Z for crisp local shadows)
    this.sunLight = new THREE.DirectionalLight(0xfff6e5, 2.3);
    this.sunLight.castShadow = true;
    this.sunLight.shadow.camera.near = 10;
    this.sunLight.shadow.camera.far = 360;
    this.sunLight.shadow.camera.left = -42;
    this.sunLight.shadow.camera.right = 42;
    this.sunLight.shadow.camera.top = 75;
    this.sunLight.shadow.camera.bottom = -45;
    this.sunLight.shadow.bias = -0.0005;
    this.scene.add(this.sunLight);
    this.scene.add(this.sunLight.target);

    this.ambientLight = new THREE.AmbientLight(0x9bbce6, 0.72);
    this.scene.add(this.ambientLight);

    this.hemiLight = new THREE.HemisphereLight(0x9fd0ff, 0x3b424c, 0.75);
    this.scene.add(this.hemiLight);
  }

  setupControlsAndUI() {
    this.input = new InputManager({
      onToggleSignalLeft: () => {
        if (!this.started || this.paused) return;
        this.playerCar.toggleLeftSignal();
        this.audio.playSignalClick(true);
      },
      onToggleSignalRight: () => {
        if (!this.started || this.paused) return;
        this.playerCar.toggleRightSignal();
        this.audio.playSignalClick(true);
      },
      onToggleHazard: () => {
        if (!this.started || this.paused) return;
        this.playerCar.toggleHazard();
        this.audio.playSignalClick(true);
      },
      onCycleHeadlights: () => {
        if (!this.started || this.paused) return;
        const mode = this.playerCar.cycleHeadlights();
        const label = mode === 2 ? 'Uzun Farlar Açık' : mode === 1 ? 'Kısa Farlar Açık' : 'Farlar Kapalı';
        this.hud.showToast(label, 'info');
      },
      onCycleWipers: () => {
        if (!this.started || this.paused) return;
        const mode = this.playerCar.cycleWipers();
        const label = mode === 2 ? 'Silecekler: Hızlı' : mode === 1 ? 'Silecekler: Normal' : 'Silecekler: Kapalı';
        this.hud.showToast(label, 'info');
      },
      onTogglePause: () => {
        if (!this.started) return;
        this.settingsModal.toggle();
      },
    });

    this.settingsModal = new SettingsModal(this.settings, {
      onOpen: () => this.setPaused(true),
      onClose: () => this.setPaused(false),
      onToggleFullscreen: () => this.toggleFullscreen(),
    });

    document.getElementById('btn-fullscreen')?.addEventListener('click', () => this.toggleFullscreen());
    document.getElementById('btn-repair-restart')?.addEventListener('click', () => {
      this.physics.repair();
      this.traffic.reset(this.physics.z);
      this.hud.showToast('Araç onarıldı — Güvenli sürüşler!', 'success');
    });

    // React live whenever any setting changes
    this.settings.subscribe((key, value) => {
      switch (key) {
        case 'graphicsQuality':
          this.applyGraphicsQuality(value);
          break;
        case 'mirrorQuality':
          this.mirrors?.setQuality(value);
          break;
        case 'lightingMode':
          this.applyLightingMode(value);
          break;
        case 'fov':
          this.driverCamera?.setFov(value);
          break;
        case 'showFps':
          this.hud.setFpsVisible(value);
          break;
        case 'controlType':
          this.input?.setControlMode(value);
          break;
        case 'masterVolume':
          this.audio.setMasterVolume(value);
          break;
        case 'engineVolume':
          this.audio.setEngineVolume(value);
          break;
        default:
          break;
      }
    });

    window.addEventListener('resize', () => this.handleResize());
  }

  applyAllSettings() {
    const s = this.settings.getAll();
    this.applyGraphicsQuality(s.graphicsQuality);
    this.applyLightingMode(s.lightingMode);
    this.mirrors?.setQuality(s.mirrorQuality);
    this.driverCamera?.setFov(s.fov);
    this.hud.setFpsVisible(s.showFps);
    this.input?.setControlMode(s.controlType);
    this.audio.setMasterVolume(s.masterVolume);
    this.audio.setEngineVolume(s.engineVolume);
  }

  applyGraphicsQuality(quality) {
    const preset = GRAPHICS_PRESETS[quality] || GRAPHICS_PRESETS.medium;
    const dpr = Math.min(window.devicePixelRatio || 1, preset.pixelRatioMax);
    this.renderer.setPixelRatio(dpr);
    this.renderer.setSize(window.innerWidth, window.innerHeight, false);

    this.renderer.shadowMap.enabled = preset.shadows;
    this.renderer.shadowMap.type = THREE.PCFSoftShadowMap;
    if (this.sunLight) {
      this.sunLight.castShadow = preset.shadows;
      this.sunLight.shadow.mapSize.set(preset.shadowMapSize, preset.shadowMapSize);
      if (this.sunLight.shadow.map) {
        this.sunLight.shadow.map.dispose();
        this.sunLight.shadow.map = null;
      }
    }
    if (this.scene.fog) {
      this.scene.fog.near = preset.fogNear;
      this.scene.fog.far = preset.fogFar;
    }
    this.traffic?.setMaxVehicles(preset.trafficMaxCount);
  }

  applyLightingMode(mode) {
    const theme = LIGHTING_THEMES[mode] || LIGHTING_THEMES.day;
    this.scene.fog.color.setHex(theme.fogColor);
    this.sunLight.color.setHex(theme.sunColor);
    this.sunLight.intensity = theme.sunIntensity;
    this.ambientLight.color.setHex(theme.ambientColor);
    this.ambientLight.intensity = theme.ambientIntensity;
    this.hemiLight.color.setHex(theme.hemiSky);
    this.hemiLight.groundColor.setHex(theme.hemiGround);
    this.hemiLight.intensity = theme.hemiIntensity;
    this.renderer.toneMappingExposure = theme.exposure;

    this.highway?.applyLightingTheme(mode);

    // Update PBR reflection environment map
    if (this.envRenderTarget) {
      this.envRenderTarget.dispose();
    }
    this.envRenderTarget = this.textures.createEnvironmentTexture(
      this.renderer,
      theme.skyTop,
      theme.skyHorizon
    );
    this.scene.environment = this.envRenderTarget.texture;

    // Automatically turn on low beams in night mode for driver convenience
    if (mode === 'night' && this.playerCar && this.playerCar.headlightMode === 0) {
      this.playerCar.headlightMode = 1;
      this.playerCar.applyHeadlightState();
    }
  }

  toggleFullscreen() {
    if (!document.fullscreenElement) {
      document.documentElement.requestFullscreen?.().catch(() => {});
    } else {
      document.exitFullscreen?.().catch(() => {});
    }
  }

  handleResize() {
    const w = window.innerWidth;
    const h = window.innerHeight;
    if (w <= 0 || h <= 0) return;
    this.renderer.setSize(w, h, false);
    this.driverCamera?.setAspect(w / h);
    this.hud.checkOrientation();
  }

  start() {
    if (this.started) return;
    this.started = true;
    this.paused = false;
    this.audio.init();
    this.hud.show();
    this.lastTimestamp = performance.now();
    this.loop(this.lastTimestamp);
  }

  setPaused(paused) {
    this.paused = paused;
    this.audio.setPaused(paused);
    if (!paused) {
      this.lastTimestamp = performance.now();
    }
  }

  loop(timestamp) {
    this.rafId = requestAnimationFrame((ts) => this.loop(ts));

    const dt = Math.min(0.05, Math.max(0.001, (timestamp - this.lastTimestamp) / 1000));
    this.lastTimestamp = timestamp;

    // FPS tracking
    this.fpsAccumTime += dt;
    this.fpsFrames++;
    if (this.fpsAccumTime >= 0.4) {
      this.currentFps = this.fpsFrames / this.fpsAccumTime;
      this.hud.updateFps(this.currentFps);
      this.fpsAccumTime = 0;
      this.fpsFrames = 0;
    }

    if (this.paused) {
      return;
    }

    // 1. Read Controls
    const ctrl = this.input.getControlState(this.physics.steerNormalized);
    this.audio.setHorn(ctrl.horn && !this.physics.isWrecked);

    // 2. Step Player Vehicle Physics
    this.physics.update(dt, ctrl, this.settings.getAll());

    // 3. Step Traffic AI & Recycling
    const trafficResult = this.traffic.update(dt, this.physics);

    // 4. Resolve Physical Collisions (Barriers + Traffic)
    const collisionEvents = this.collisions.resolve(
      dt,
      this.physics,
      this.traffic.getActiveVehicles()
    );

    if (collisionEvents.length > 0) {
      for (const ev of collisionEvents) {
        this.driverCamera.addImpactShake(ev.intensity);
        this.audio.playCollision(ev.intensity, ev.type === 'barrier');
        this.hud.triggerDamageFlash(ev.intensity);
        this.missions.onCollision();
      }
      const maxDmg = Math.max(...collisionEvents.map((e) => e.damage || 0));
      if (maxDmg >= 8) {
        this.hud.showToast(`Çarpışma! (-%${maxDmg} Araç Sağlığı)`, 'danger');
      }
    }

    // 5. Update Highway & Sun shadow bounds
    const lightingMode = this.settings.get('lightingMode');
    this.highway.update(this.physics.z, lightingMode);
    const theme = LIGHTING_THEMES[lightingMode] || LIGHTING_THEMES.day;
    this.sunLight.position.set(
      this.physics.x + theme.sunPos[0] * 0.45,
      theme.sunPos[1] * 0.65,
      this.physics.z + theme.sunPos[2] * 0.35
    );
    this.sunLight.target.position.set(this.physics.x, 0, this.physics.z - 28);
    this.sunLight.target.updateMatrixWorld();

    // 6. Sync 3D Cockpit, Steering Wheel, Indicators, Wipers & Instrument Cluster
    const signalState = this.playerCar.update(dt, this.physics, lightingMode);
    if (signalState.relayClick) {
      this.audio.playSignalClick(this.playerCar.blinkOn);
    }

    // 7. Update Driver Camera & Procedural Web Audio
    this.driverCamera.update(dt, this.physics);
    this.audio.update(this.physics);

    // 8. Update Missions & HUD
    this.missions.update(dt, this.physics, trafficResult.overtakenCount);
    this.hud.update(dt, this.physics, this.playerCar, signalState, this.missions.getCurrentMission());

    // 9. Render Real-Time 3D Rearview Mirrors, then Main Driver View
    this.mirrors.render();
    this.renderer.render(this.scene, this.driverCamera.camera);
  }
}
