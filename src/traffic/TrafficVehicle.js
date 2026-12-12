import * as THREE from 'three';
import { HIGHWAY_CONFIG } from '../game/Config.js';

export const VEHICLE_ARCHETYPES = [
  {
    type: 'sedan',
    label: 'Sedan',
    width: 1.88,
    length: 4.55,
    height: 1.44,
    minSpeedKmh: 76,
    maxSpeedKmh: 118,
    colors: [0x1d4ed8, 0x111827, 0x9ca3af, 0x7f1d1d, 0x0f766e],
    allowedLanes: [0, 1, 2],
  },
  {
    type: 'hatchback',
    label: 'Hatchback',
    width: 1.82,
    length: 4.05,
    height: 1.46,
    minSpeedKmh: 72,
    maxSpeedKmh: 112,
    colors: [0xdc2626, 0xea580c, 0x2563eb, 0xf3f4f6, 0x475569],
    allowedLanes: [0, 1, 2],
  },
  {
    type: 'suv',
    label: 'SUV',
    width: 2.02,
    length: 4.82,
    height: 1.78,
    minSpeedKmh: 78,
    maxSpeedKmh: 116,
    colors: [0xf1f5f9, 0x1e293b, 0x334155, 0x14532d, 0x78350f],
    allowedLanes: [0, 1, 2],
  },
  {
    type: 'coupe',
    label: 'Sport Coupe',
    width: 1.92,
    length: 4.45,
    height: 1.32,
    minSpeedKmh: 96,
    maxSpeedKmh: 136,
    colors: [0xeab308, 0x2563eb, 0xef4444, 0xf8fafc],
    allowedLanes: [0, 1],
  },
  {
    type: 'van',
    label: 'Ticari Van',
    width: 2.05,
    length: 5.25,
    height: 2.22,
    minSpeedKmh: 66,
    maxSpeedKmh: 94,
    colors: [0xe2e8f0, 0xcbd5e1, 0x3b82f6],
    allowedLanes: [1, 2],
  },
  {
    type: 'truck',
    label: 'Kamyonet',
    width: 2.34,
    length: 6.9,
    height: 2.95,
    minSpeedKmh: 58,
    maxSpeedKmh: 82,
    colors: [0xf8fafc, 0x94a3b8, 0x0369a1, 0xb91c1c],
    allowedLanes: [2, 1],
  },
];

let nextVehicleId = 1;

export class TrafficVehicle {
  constructor(archetypeIndex, colorHex, plateTexture) {
    this.id = nextVehicleId++;
    this.archetype = VEHICLE_ARCHETYPES[archetypeIndex % VEHICLE_ARCHETYPES.length];
    this.colorHex = colorHex;

    this.width = this.archetype.width;
    this.length = this.archetype.length;
    this.height = this.archetype.height;

    // Physics / AI state
    this.active = false;
    this.x = 0;
    this.z = 0;
    this.vx = 0;
    this.speed = 25;
    this.targetSpeed = 25;
    this.laneIndex = 1;
    this.targetLaneIndex = 1;
    this.laneChangeState = 'idle'; // 'idle' | 'signaling' | 'changing'
    this.laneChangeTimer = 0;
    this.laneChangeCooldown = 3;
    this.isBraking = false;
    this.impactRecoveryTimer = 0;
    this.overtakenByPlayer = false;
    this.blinkPhase = 0;

    // 3D meshes
    this.root = new THREE.Group();
    this.wheels = [];
    this.brakeLightMats = [];
    this.leftBlinkerMats = [];
    this.rightBlinkerMats = [];

    this.buildMesh(plateTexture);
  }

  buildMesh(plateTexture) {
    const w = this.width;
    const l = this.length;
    const type = this.archetype.type;

    const bodyMat = new THREE.MeshStandardMaterial({
      color: this.colorHex,
      roughness: 0.26,
      metalness: 0.62,
    });

    const cabinGlassMat = new THREE.MeshStandardMaterial({
      color: 0x0f172a,
      roughness: 0.12,
      metalness: 0.85,
    });

    const trimMat = new THREE.MeshStandardMaterial({
      color: 0x181c24,
      roughness: 0.72,
      metalness: 0.2,
    });

    const chromeMat = new THREE.MeshStandardMaterial({
      color: 0xcbd5e1,
      roughness: 0.22,
      metalness: 0.88,
    });

    const wheelRubberMat = new THREE.MeshStandardMaterial({
      color: 0x14161a,
      roughness: 0.88,
      metalness: 0.05,
    });

    const headlightMat = new THREE.MeshStandardMaterial({
      color: 0xfefce8,
      emissive: 0xfff8d6,
      emissiveIntensity: 1.4,
      roughness: 0.15,
    });

    const tailLightMat = new THREE.MeshStandardMaterial({
      color: 0x991b1b,
      emissive: 0xdc2626,
      emissiveIntensity: 0.75,
      roughness: 0.25,
    });
    this.brakeLightMats.push(tailLightMat);

    const leftBlinkMat = new THREE.MeshStandardMaterial({
      color: 0x78350f,
      emissive: 0xf59e0b,
      emissiveIntensity: 0,
    });
    const rightBlinkMat = new THREE.MeshStandardMaterial({
      color: 0x78350f,
      emissive: 0xf59e0b,
      emissiveIntensity: 0,
    });
    this.leftBlinkerMats.push(leftBlinkMat);
    this.rightBlinkerMats.push(rightBlinkMat);

    // Build distinct vehicle body silhouettes per archetype
    if (type === 'truck') {
      // Cab front (-Z)
      const cab = new THREE.Mesh(new THREE.BoxGeometry(w * 0.92, 1.85, 2.05), bodyMat);
      cab.position.set(0, 1.38, -l * 0.5 + 1.05);
      cab.castShadow = true;
      cab.receiveShadow = true;
      this.root.add(cab);

      const cabWindshield = new THREE.Mesh(new THREE.BoxGeometry(w * 0.84, 0.72, 0.12), cabinGlassMat);
      cabWindshield.position.set(0, 1.72, -l * 0.5 + 0.04);
      this.root.add(cabWindshield);

      // Cargo box rear (+Z)
      const cargoMat = new THREE.MeshStandardMaterial({
        color: 0xf1f5f9,
        roughness: 0.55,
        metalness: 0.15,
      });
      const cargo = new THREE.Mesh(new THREE.BoxGeometry(w, 2.28, l - 2.3), cargoMat);
      cargo.position.set(0, 1.78, 1.05);
      cargo.castShadow = true;
      cargo.receiveShadow = true;
      this.root.add(cargo);

      // Chassis rail under cargo
      const chassis = new THREE.Mesh(new THREE.BoxGeometry(w * 0.88, 0.36, l * 0.95), trimMat);
      chassis.position.set(0, 0.52, 0);
      this.root.add(chassis);
    } else if (type === 'van') {
      const lower = new THREE.Mesh(new THREE.BoxGeometry(w, 0.92, l), bodyMat);
      lower.position.set(0, 0.78, 0);
      lower.castShadow = true;
      lower.receiveShadow = true;
      this.root.add(lower);

      const upper = new THREE.Mesh(new THREE.BoxGeometry(w * 0.95, 1.02, l * 0.86), bodyMat);
      upper.position.set(0, 1.66, 0.25);
      upper.castShadow = true;
      this.root.add(upper);

      const windshield = new THREE.Mesh(new THREE.BoxGeometry(w * 0.86, 0.68, 0.1), cabinGlassMat);
      windshield.position.set(0, 1.62, -l * 0.42);
      windshield.rotation.x = 0.26;
      this.root.add(windshield);
    } else {
      // Sedan / Hatchback / SUV / Sport Coupe
      const lowerHeight = type === 'suv' ? 0.78 : type === 'coupe' ? 0.56 : 0.64;
      const lowerY = 0.34 + lowerHeight * 0.5;
      const body = new THREE.Mesh(new THREE.BoxGeometry(w, lowerHeight, l), bodyMat);
      body.position.set(0, lowerY, 0);
      body.castShadow = true;
      body.receiveShadow = true;
      this.root.add(body);

      const cabinLen =
        type === 'hatchback' ? l * 0.62 : type === 'suv' ? l * 0.68 : type === 'coupe' ? l * 0.48 : l * 0.54;
      const cabinH = type === 'suv' ? 0.68 : type === 'coupe' ? 0.44 : 0.54;
      const cabinZ = type === 'hatchback' ? 0.25 : type === 'suv' ? 0.28 : 0.14;

      const cabin = new THREE.Mesh(new THREE.BoxGeometry(w * 0.86, cabinH, cabinLen), bodyMat);
      cabin.position.set(0, lowerY + lowerHeight * 0.5 + cabinH * 0.45, cabinZ);
      cabin.castShadow = true;
      this.root.add(cabin);

      // Glass greenhouse wrap
      const glass = new THREE.Mesh(
        new THREE.BoxGeometry(w * 0.88, cabinH * 0.76, cabinLen * 0.92),
        cabinGlassMat
      );
      glass.position.set(0, lowerY + lowerHeight * 0.5 + cabinH * 0.44, cabinZ);
      this.root.add(glass);

      // Front & rear bumpers
      const frontBumper = new THREE.Mesh(new THREE.BoxGeometry(w * 0.98, 0.22, 0.16), trimMat);
      frontBumper.position.set(0, 0.36, -l * 0.5 - 0.02);
      this.root.add(frontBumper);

      const rearBumper = new THREE.Mesh(new THREE.BoxGeometry(w * 0.98, 0.24, 0.16), trimMat);
      rearBumper.position.set(0, 0.36, l * 0.5 + 0.02);
      this.root.add(rearBumper);

      // Side mirrors
      for (const sx of [-1, 1]) {
        const mir = new THREE.Mesh(new THREE.BoxGeometry(0.16, 0.1, 0.12), bodyMat);
        mir.position.set(sx * (w * 0.52), lowerY + lowerHeight * 0.46, -l * 0.14);
        this.root.add(mir);
      }
    }

    // Front grille & Headlights (-Z)
    const grille = new THREE.Mesh(new THREE.BoxGeometry(w * 0.46, 0.24, 0.08), trimMat);
    grille.position.set(0, 0.66, -l * 0.5 - 0.02);
    this.root.add(grille);

    for (const sx of [-1, 1]) {
      const hl = new THREE.Mesh(new THREE.BoxGeometry(0.32, 0.15, 0.08), headlightMat);
      hl.position.set(sx * (w * 0.35), 0.72, -l * 0.5 - 0.02);
      this.root.add(hl);

      // Rear taillights & brake lamps (+Z)
      const tl = new THREE.Mesh(new THREE.BoxGeometry(0.38, 0.16, 0.08), tailLightMat);
      tl.position.set(sx * (w * 0.34), 0.78, l * 0.5 + 0.03);
      this.root.add(tl);

      // Front & rear turn signal indicator strips
      const bMat = sx < 0 ? leftBlinkMat : rightBlinkMat;
      const rearBlink = new THREE.Mesh(new THREE.BoxGeometry(0.14, 0.12, 0.085), bMat);
      rearBlink.position.set(sx * (w * 0.45), 0.78, l * 0.5 + 0.035);
      this.root.add(rearBlink);

      const frontBlink = new THREE.Mesh(new THREE.BoxGeometry(0.14, 0.11, 0.085), bMat);
      frontBlink.position.set(sx * (w * 0.45), 0.72, -l * 0.5 - 0.025);
      this.root.add(frontBlink);
    }

    // High-mounted 3rd brake light strip
    const thirdBrake = new THREE.Mesh(new THREE.BoxGeometry(0.46, 0.055, 0.05), tailLightMat);
    thirdBrake.position.set(0, type === 'truck' ? 2.75 : type === 'van' ? 2.05 : 1.15, l * 0.5 + 0.02);
    this.root.add(thirdBrake);

    // Rear License Plate
    if (plateTexture) {
      const plate = new THREE.Mesh(
        new THREE.PlaneGeometry(0.52, 0.13),
        new THREE.MeshBasicMaterial({ map: plateTexture })
      );
      plate.position.set(0, 0.54, l * 0.5 + 0.06);
      this.root.add(plate);
    }

    // 4 Spinning Wheels with metallic rims
    const wheelR = type === 'truck' ? 0.44 : type === 'suv' || type === 'van' ? 0.38 : 0.33;
    const wheelW = 0.24;
    const wheelGeo = new THREE.CylinderGeometry(wheelR, wheelR, wheelW, 14);
    wheelGeo.rotateZ(Math.PI * 0.5);
    const rimGeo = new THREE.CylinderGeometry(wheelR * 0.62, wheelR * 0.62, wheelW + 0.02, 10);
    rimGeo.rotateZ(Math.PI * 0.5);

    const zFront = -l * 0.32;
    const zRear = l * 0.32;
    const xWheel = w * 0.47;

    for (const wz of [zFront, zRear]) {
      for (const wx of [-xWheel, xWheel]) {
        const wGroup = new THREE.Group();
        wGroup.position.set(wx, wheelR, wz);
        wGroup.add(new THREE.Mesh(wheelGeo, wheelRubberMat));
        wGroup.add(new THREE.Mesh(rimGeo, chromeMat));
        this.root.add(wGroup);
        this.wheels.push({ group: wGroup, radius: wheelR });
      }
    }
  }

  spawn(laneIndex, zPos, cruiseSpeedMs) {
    this.active = true;
    this.root.visible = true;
    this.laneIndex = laneIndex;
    this.targetLaneIndex = laneIndex;
    this.x = HIGHWAY_CONFIG.laneCenters[laneIndex];
    this.z = zPos;
    this.vx = 0;
    this.speed = cruiseSpeedMs;
    this.targetSpeed = cruiseSpeedMs;
    this.laneChangeState = 'idle';
    this.laneChangeTimer = 0;
    this.laneChangeCooldown = 2 + Math.random() * 4;
    this.isBraking = false;
    this.impactRecoveryTimer = 0;
    this.overtakenByPlayer = zPos > 0;
    this.root.position.set(this.x, 0, this.z);
    this.root.rotation.set(0, 0, 0);
  }

  deactivate() {
    this.active = false;
    this.root.visible = false;
  }

  onImpact(deltaVx, deltaSpeed) {
    this.vx += deltaVx;
    this.speed = Math.max(4, this.speed + deltaSpeed);
    this.impactRecoveryTimer = 1.4;
    this.laneChangeState = 'idle';
    this.targetLaneIndex = this.getClosestLaneIndex();
  }

  getClosestLaneIndex() {
    let best = 1;
    let minD = Infinity;
    for (let i = 0; i < HIGHWAY_CONFIG.laneCenters.length; i++) {
      const d = Math.abs(this.x - HIGHWAY_CONFIG.laneCenters[i]);
      if (d < minD) {
        minD = d;
        best = i;
      }
    }
    return best;
  }

  updateVisuals(dt) {
    this.root.position.set(this.x, 0, this.z);
    // Subtle yaw angle while changing lanes
    const laneYaw = Math.max(-0.14, Math.min(0.14, -this.vx * 0.032));
    this.root.rotation.y += (laneYaw - this.root.rotation.y) * Math.min(1, dt * 8);

    // Spin wheels proportionally to speed
    for (const w of this.wheels) {
      w.group.rotation.x -= (this.speed / w.radius) * dt;
    }

    // Dynamic glowing brake lights
    const brakeIntensity = this.isBraking ? 3.2 : 0.72;
    for (const mat of this.brakeLightMats) {
      mat.emissiveIntensity = brakeIntensity;
    }

    // Turn signal blinkers when signaling or changing lanes
    const wantsLeft =
      (this.laneChangeState === 'signaling' || this.laneChangeState === 'changing') &&
      this.targetLaneIndex < this.laneIndex;
    const wantsRight =
      (this.laneChangeState === 'signaling' || this.laneChangeState === 'changing') &&
      this.targetLaneIndex > this.laneIndex;

    this.blinkPhase += dt * 7.5;
    const blinkOn = Math.sin(this.blinkPhase) > 0;

    for (const m of this.leftBlinkerMats) {
      m.emissiveIntensity = wantsLeft && blinkOn ? 2.6 : 0;
    }
    for (const m of this.rightBlinkerMats) {
      m.emissiveIntensity = wantsRight && blinkOn ? 2.6 : 0;
    }
  }
}
