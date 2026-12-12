import * as THREE from 'three';
import { MIRROR_PRESETS } from '../game/Config.js';

/**
 * Real-time 3-camera rearview mirror system (Left, Right, Center).
 * Renders live 3D scene reflections onto dedicated WebGLRenderTargets
 * with accurate horizontal mirror flipping and configurable quality/throttling.
 */
export class MirrorSystem {
  constructor(renderer, scene, playerCar, quality = 'medium') {
    this.renderer = renderer;
    this.scene = scene;
    this.playerCar = playerCar;
    this.quality = quality;
    this.frameCounter = 0;
    this.mirrors = [];

    this._worldPos = new THREE.Vector3();
    this._lookTarget = new THREE.Vector3();
    this._localOffset = new THREE.Vector3();
    this._localTarget = new THREE.Vector3();

    this.setupMirrors();
    this.setQuality(quality);
  }

  setupMirrors() {
    // Define exact camera placement & rear viewing angles in playerCar local space
    // Car forward is -Z, so rear is +Z.
    const specs = [
      {
        key: 'left',
        fov: 44,
        aspect: 0.20 / 0.115,
        localPos: new THREE.Vector3(-1.02, 1.08, -0.58),
        // Angled slightly outward (-X) so left lane & approaching overtaking cars appear clearly
        localLook: new THREE.Vector3(-3.8, 0.92, 26.0),
      },
      {
        key: 'right',
        fov: 44,
        aspect: 0.21 / 0.115,
        localPos: new THREE.Vector3(1.02, 1.08, -0.58),
        // Angled slightly outward (+X) to cover right lane & blind spot
        localLook: new THREE.Vector3(3.8, 0.92, 26.0),
      },
      {
        key: 'center',
        fov: 38,
        aspect: 0.27 / 0.075,
        localPos: new THREE.Vector3(0.0, 1.38, 0.65),
        // Looks straight down the rear highway
        localLook: new THREE.Vector3(0.0, 1.08, 42.0),
      },
    ];

    const preset = MIRROR_PRESETS[this.quality] || MIRROR_PRESETS.medium;

    for (const spec of specs) {
      const camera = new THREE.PerspectiveCamera(spec.fov, spec.aspect, 0.4, 240);
      const rt = this.createRenderTarget(preset.width, preset.height);

      const mirrorObj = {
        key: spec.key,
        camera,
        renderTarget: rt,
        localPos: spec.localPos,
        localLook: spec.localLook,
      };

      this.bindTextureToPlane(spec.key, rt.texture);
      this.mirrors.push(mirrorObj);
    }
  }

  createRenderTarget(width, height) {
    const rt = new THREE.WebGLRenderTarget(width, height, {
      minFilter: THREE.LinearFilter,
      magFilter: THREE.LinearFilter,
      format: THREE.RGBAFormat,
      depthBuffer: true,
      stencilBuffer: false,
    });
    // Horizontal mirror reflection is handled natively via flipped mirror glass UVs in PlayerCar.js
    rt.texture.colorSpace = THREE.SRGBColorSpace;
    return rt;
  }

  bindTextureToPlane(key, texture) {
    const plane = this.playerCar.mirrorPlanes[key];
    if (!plane) return;
    plane.material.map = texture;
    plane.material.needsUpdate = true;
  }

  setQuality(quality) {
    this.quality = quality in MIRROR_PRESETS ? quality : 'medium';
    const preset = MIRROR_PRESETS[this.quality];

    for (const m of this.mirrors) {
      const oldRt = m.renderTarget;
      const newRt = this.createRenderTarget(preset.width, preset.height);
      m.renderTarget = newRt;
      this.bindTextureToPlane(m.key, newRt.texture);
      if (oldRt) oldRt.dispose();
    }
  }

  render() {
    const preset = MIRROR_PRESETS[this.quality] || MIRROR_PRESETS.medium;
    const interval = preset.updateInterval;
    this.frameCounter++;

    // Ensure world matrices of player car are current
    this.playerCar.root.updateMatrixWorld(true);

    // Hide player cabin interior during rear-view pass so cabin walls never occlude rear traffic
    this.playerCar.setInteriorVisible(false);

    const prevTarget = this.renderer.getRenderTarget();
    const prevShadowAuto = this.renderer.shadowMap.autoUpdate;
    this.renderer.shadowMap.autoUpdate = false;

    for (let i = 0; i < this.mirrors.length; i++) {
      // Stagger updates cleanly on medium/low quality presets for stable mobile FPS
      if (interval > 1 && (this.frameCounter + i) % interval !== 0) {
        continue;
      }

      const m = this.mirrors[i];
      this._localOffset.copy(m.localPos);
      this._localTarget.copy(m.localLook);

      this._worldPos.copy(this._localOffset).applyMatrix4(this.playerCar.root.matrixWorld);
      this._lookTarget.copy(this._localTarget).applyMatrix4(this.playerCar.root.matrixWorld);

      m.camera.position.copy(this._worldPos);
      m.camera.lookAt(this._lookTarget);

      this.renderer.setRenderTarget(m.renderTarget);
      this.renderer.clear();
      this.renderer.render(this.scene, m.camera);
    }

    this.renderer.shadowMap.autoUpdate = prevShadowAuto;
    this.renderer.setRenderTarget(prevTarget);
    this.playerCar.setInteriorVisible(true);
  }

  dispose() {
    for (const m of this.mirrors) {
      if (m.renderTarget) m.renderTarget.dispose();
    }
    this.mirrors = [];
  }
}
