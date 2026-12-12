import * as THREE from 'three';
import { DashboardCanvas } from './DashboardCanvas.js';

export class PlayerCar {
  constructor(textures) {
    this.textures = textures;
    this.root = new THREE.Group();
    this.chassisGroup = new THREE.Group();
    this.interiorGroup = new THREE.Group();
    this.chassisGroup.add(this.interiorGroup);
    this.root.add(this.chassisGroup);

    // Vehicle control states
    this.leftSignal = false;
    this.rightSignal = false;
    this.hazard = false;
    this.headlightMode = 0; // 0 = Off, 1 = Low Beam, 2 = High Beam
    this.wiperMode = 0; // 0 = Off, 1 = Slow, 2 = Fast
    this.wiperPhase = 0;
    this.rainClearFactor = 0; // Prepared hook for future rain/weather system

    this.blinkTimer = 0;
    this.blinkOn = false;
    this.lastBlinkState = false;
    this.elapsedTime = 0;

    // Dashboard live texture
    this.dashboard = new DashboardCanvas();
    this.infotainmentCanvas = null;
    this.infotainmentCtx = null;
    this.infotainmentTex = null;
    this.lastInfoDraw = 0;

    // References to animated / interactive sub-meshes
    this.steeringWheelPivot = null;
    this.leftWiperPivot = null;
    this.rightWiperPivot = null;
    this.mirrorPlanes = {};
    this.mirrorMounts = {};

    // Exterior Lights
    this.headlightLeft = null;
    this.headlightRight = null;
    this.headlightTargetLeft = null;
    this.headlightTargetRight = null;
    this.beamCones = [];
    this.signalLightLeft = null;
    this.signalLightRight = null;
    this.signalIndicatorMeshLeft = null;
    this.signalIndicatorMeshRight = null;

    this.buildCockpit();
    this.buildMirrors();
    this.buildWipers();
    this.buildExteriorLights();
  }

  buildCockpit() {
    const leatherBump = this.textures.getLeatherBumpTexture();
    const carbonTex = this.textures.getCarbonTexture();

    const softDashMat = new THREE.MeshStandardMaterial({
      color: 0x181c24,
      roughness: 0.78,
      metalness: 0.08,
      bumpMap: leatherBump,
      bumpScale: 0.004,
    });

    const darkTrimMat = new THREE.MeshStandardMaterial({
      color: 0x10131a,
      roughness: 0.65,
      metalness: 0.15,
    });

    const carbonMat = new THREE.MeshStandardMaterial({
      map: carbonTex,
      roughness: 0.36,
      metalness: 0.32,
    });

    const brushedAluMat = new THREE.MeshStandardMaterial({
      color: 0xaab4c2,
      roughness: 0.28,
      metalness: 0.85,
    });

    const stitchMat = new THREE.MeshStandardMaterial({
      color: 0xef4444,
      roughness: 0.5,
      metalness: 0.1,
    });

    const hoodPaintMat = new THREE.MeshStandardMaterial({
      color: 0x1d3557,
      roughness: 0.2,
      metalness: 0.72,
    });

    // --- VISIBLE FRONT HOOD (KAPUT) ---
    const hoodGroup = new THREE.Group();
    const hoodMain = new THREE.Mesh(new THREE.BoxGeometry(1.56, 0.08, 1.18), hoodPaintMat);
    hoodMain.position.set(0, 0.84, -1.68);
    hoodMain.rotation.x = 0.065;
    hoodGroup.add(hoodMain);

    // Sculpted hood power-bulge creases
    for (const sx of [-0.46, 0.46]) {
      const crease = new THREE.Mesh(new THREE.BoxGeometry(0.16, 0.04, 1.05), hoodPaintMat);
      crease.position.set(sx, 0.885, -1.66);
      crease.rotation.x = 0.07;
      crease.rotation.z = sx < 0 ? 0.12 : -0.12;
      hoodGroup.add(crease);
    }
    // Side front fenders
    for (const sx of [-0.82, 0.82]) {
      const fender = new THREE.Mesh(new THREE.BoxGeometry(0.14, 0.14, 1.15), hoodPaintMat);
      fender.position.set(sx, 0.83, -1.66);
      fender.rotation.x = 0.05;
      hoodGroup.add(fender);
    }
    this.interiorGroup.add(hoodGroup);

    // --- MAIN DASHBOARD (ON KONSOL) ---
    const dashUpper = new THREE.Mesh(new THREE.BoxGeometry(1.74, 0.16, 0.62), softDashMat);
    dashUpper.position.set(0, 0.88, -0.78);
    dashUpper.rotation.x = 0.08;
    this.interiorGroup.add(dashUpper);

    // Lower dashboard fascia + glovebox (Torpido)
    const dashLower = new THREE.Mesh(new THREE.BoxGeometry(1.72, 0.32, 0.42), darkTrimMat);
    dashLower.position.set(0, 0.66, -0.68);
    this.interiorGroup.add(dashLower);

    // Brushed aluminum horizontal accent strip across passenger side
    const aluStrip = new THREE.Mesh(new THREE.BoxGeometry(0.86, 0.024, 0.03), brushedAluMat);
    aluStrip.position.set(0.36, 0.84, -0.47);
    this.interiorGroup.add(aluStrip);

    // Glovebox panel + chrome handle
    const glovebox = new THREE.Mesh(new THREE.BoxGeometry(0.56, 0.21, 0.03), softDashMat);
    glovebox.position.set(0.45, 0.67, -0.47);
    this.interiorGroup.add(glovebox);

    const gloveLatch = new THREE.Mesh(new THREE.BoxGeometry(0.09, 0.018, 0.025), brushedAluMat);
    gloveLatch.position.set(0.28, 0.74, -0.455);
    this.interiorGroup.add(gloveLatch);

    // --- AIR VENTS (HAVALANDIRMA MENFEZLERI) ---
    const ventPositions = [
      [-0.72, 0.84, -0.49],
      [-0.02, 0.82, -0.48],
      [0.14, 0.82, -0.48],
      [0.72, 0.84, -0.49],
    ];
    for (const [vx, vy, vz] of ventPositions) {
      const ventFrame = new THREE.Mesh(new THREE.BoxGeometry(0.13, 0.065, 0.04), brushedAluMat);
      ventFrame.position.set(vx, vy, vz);
      this.interiorGroup.add(ventFrame);

      const ventBack = new THREE.Mesh(new THREE.BoxGeometry(0.115, 0.052, 0.045), darkTrimMat);
      ventBack.position.set(vx, vy, vz + 0.002);
      this.interiorGroup.add(ventBack);

      // Louver slats
      for (let s = -1; s <= 1; s++) {
        const slat = new THREE.Mesh(new THREE.BoxGeometry(0.11, 0.005, 0.05), softDashMat);
        slat.position.set(vx, vy + s * 0.014, vz + 0.004);
        this.interiorGroup.add(slat);
      }
    }

    // --- INSTRUMENT CLUSTER BINNACLE (GOSTERGE PANELI) ---
    const binnacleMat = softDashMat.clone();
    binnacleMat.side = THREE.DoubleSide;
    const binnacleHood = new THREE.Mesh(
      new THREE.CylinderGeometry(0.215, 0.225, 0.18, 24, 1, true, Math.PI * 0.58, Math.PI * 0.84),
      binnacleMat
    );
    binnacleHood.rotation.x = Math.PI * 0.5;
    binnacleHood.position.set(-0.35, 0.92, -0.55);
    this.interiorGroup.add(binnacleHood);

    const binnacleBack = new THREE.Mesh(new THREE.BoxGeometry(0.42, 0.175, 0.07), darkTrimMat);
    binnacleBack.position.set(-0.35, 0.995, -0.635);
    this.interiorGroup.add(binnacleBack);

    const clusterMat = new THREE.MeshBasicMaterial({
      map: this.dashboard.texture,
      toneMapped: false,
    });
    const clusterScreen = new THREE.Mesh(new THREE.PlaneGeometry(0.38, 0.142), clusterMat);
    clusterScreen.position.set(-0.35, 0.995, -0.592);
    clusterScreen.rotation.x = -0.1;
    this.interiorGroup.add(clusterScreen);

    // --- CENTER INFOTAINMENT SCREEN & CONSOLE ---
    const infoBezel = new THREE.Mesh(new THREE.BoxGeometry(0.27, 0.16, 0.03), darkTrimMat);
    infoBezel.position.set(0.06, 0.95, -0.56);
    infoBezel.rotation.y = -0.14;
    this.interiorGroup.add(infoBezel);

    this.infotainmentCanvas = document.createElement('canvas');
    this.infotainmentCanvas.width = 512;
    this.infotainmentCanvas.height = 288;
    this.infotainmentCtx = this.infotainmentCanvas.getContext('2d');
    this.infotainmentTex = new THREE.CanvasTexture(this.infotainmentCanvas);
    this.infotainmentTex.colorSpace = THREE.SRGBColorSpace;

    const infoScreen = new THREE.Mesh(
      new THREE.PlaneGeometry(0.245, 0.138),
      new THREE.MeshBasicMaterial({ map: this.infotainmentTex, toneMapped: false })
    );
    infoScreen.position.set(0.062, 0.95, -0.543);
    infoScreen.rotation.y = -0.14;
    this.interiorGroup.add(infoScreen);

    // Center console tunnel + gear shifter
    const consoleTunnel = new THREE.Mesh(new THREE.BoxGeometry(0.28, 0.24, 0.85), carbonMat);
    consoleTunnel.position.set(0.04, 0.56, -0.2);
    this.interiorGroup.add(consoleTunnel);

    const shifterStick = new THREE.Mesh(new THREE.CylinderGeometry(0.012, 0.016, 0.11, 12), brushedAluMat);
    shifterStick.position.set(0.02, 0.72, -0.26);
    this.interiorGroup.add(shifterStick);

    const shifterKnob = new THREE.Mesh(new THREE.BoxGeometry(0.045, 0.06, 0.04), softDashMat);
    shifterKnob.position.set(0.02, 0.78, -0.26);
    this.interiorGroup.add(shifterKnob);

    // --- STEERING COLUMN & REALISTIC 3D STEERING WHEEL ---
    const column = new THREE.Mesh(new THREE.CylinderGeometry(0.042, 0.052, 0.34, 16), darkTrimMat);
    column.rotation.x = Math.PI * 0.5 - 0.28;
    column.position.set(-0.35, 0.86, -0.42);
    this.interiorGroup.add(column);

    // Signal stalk (left) & Wiper stalk (right)
    const leftStalk = new THREE.Mesh(new THREE.CylinderGeometry(0.006, 0.008, 0.12, 8), darkTrimMat);
    leftStalk.rotation.z = Math.PI * 0.5 + 0.18;
    leftStalk.position.set(-0.44, 0.88, -0.35);
    this.interiorGroup.add(leftStalk);

    const rightStalk = new THREE.Mesh(new THREE.CylinderGeometry(0.006, 0.008, 0.12, 8), darkTrimMat);
    rightStalk.rotation.z = -Math.PI * 0.5 - 0.18;
    rightStalk.position.set(-0.26, 0.88, -0.35);
    this.interiorGroup.add(rightStalk);

    // Steering wheel mount tilted toward driver
    const wheelMount = new THREE.Group();
    wheelMount.position.set(-0.35, 0.865, -0.25);
    wheelMount.rotation.x = -0.28;
    this.interiorGroup.add(wheelMount);

    // Rotating steering wheel pivot (rotates around local Z)
    this.steeringWheelPivot = new THREE.Group();
    wheelMount.add(this.steeringWheelPivot);

    const rimRadius = 0.168;
    const rimTube = 0.0175;
    const rimMesh = new THREE.Mesh(
      new THREE.TorusGeometry(rimRadius, rimTube, 18, 48),
      softDashMat
    );
    this.steeringWheelPivot.add(rimMesh);

    // Motorsport red center-top marker band
    const topMarker = new THREE.Mesh(
      new THREE.TorusGeometry(rimRadius, rimTube + 0.0012, 12, 12, 0.16),
      stitchMat
    );
    topMarker.rotation.z = Math.PI * 0.5 - 0.08;
    this.steeringWheelPivot.add(topMarker);

    // Center airbag hub
    const hub = new THREE.Mesh(new THREE.CylinderGeometry(0.062, 0.068, 0.036, 24), softDashMat);
    hub.rotation.x = Math.PI * 0.5;
    hub.position.z = 0.006;
    this.steeringWheelPivot.add(hub);

    // Metallic emblem ring on hub
    const emblemRing = new THREE.Mesh(new THREE.TorusGeometry(0.022, 0.0032, 10, 24), brushedAluMat);
    emblemRing.position.z = 0.025;
    this.steeringWheelPivot.add(emblemRing);

    const emblemBar = new THREE.Mesh(new THREE.BoxGeometry(0.032, 0.005, 0.004), brushedAluMat);
    emblemBar.position.z = 0.025;
    this.steeringWheelPivot.add(emblemBar);

    // 3 Brushed metallic spokes + multifunction button pods
    const leftSpoke = new THREE.Mesh(new THREE.BoxGeometry(0.115, 0.028, 0.016), brushedAluMat);
    leftSpoke.position.set(-0.105, -0.004, 0);
    this.steeringWheelPivot.add(leftSpoke);

    const rightSpoke = new THREE.Mesh(new THREE.BoxGeometry(0.115, 0.028, 0.016), brushedAluMat);
    rightSpoke.position.set(0.105, -0.004, 0);
    this.steeringWheelPivot.add(rightSpoke);

    const bottomSpoke = new THREE.Mesh(new THREE.BoxGeometry(0.036, 0.115, 0.016), brushedAluMat);
    bottomSpoke.position.set(0, -0.105, 0);
    this.steeringWheelPivot.add(bottomSpoke);

    for (const bx of [-0.088, 0.088]) {
      const btnPod = new THREE.Mesh(new THREE.BoxGeometry(0.032, 0.022, 0.012), darkTrimMat);
      btnPod.position.set(bx, -0.004, 0.011);
      this.steeringWheelPivot.add(btnPod);
    }

    // --- A-PILLARS, ROOF HEADER, SUN VISORS & DOOR PANELS ---
    const headlinerMat = new THREE.MeshStandardMaterial({
      color: 0x262b34,
      roughness: 0.9,
      metalness: 0.02,
    });

    // Left & Right A-Pillars
    for (const side of [-1, 1]) {
      const pillar = new THREE.Mesh(new THREE.BoxGeometry(0.082, 0.86, 0.095), headlinerMat);
      pillar.position.set(side * 0.81, 1.24, -0.68);
      pillar.rotation.x = 0.72;
      pillar.rotation.z = side * 0.11;
      this.interiorGroup.add(pillar);

      // Door top panel / windowsill
      const doorTop = new THREE.Mesh(new THREE.BoxGeometry(0.12, 0.44, 1.25), softDashMat);
      doorTop.position.set(side * 0.86, 0.74, -0.18);
      this.interiorGroup.add(doorTop);

      // Door brushed aluminum trim strip
      const doorTrim = new THREE.Mesh(new THREE.BoxGeometry(0.02, 0.025, 0.95), brushedAluMat);
      doorTrim.position.set(side * 0.795, 0.85, -0.22);
      this.interiorGroup.add(doorTrim);
    }

    // Roof header above windshield
    const roofHeader = new THREE.Mesh(new THREE.BoxGeometry(1.66, 0.12, 0.56), headlinerMat);
    roofHeader.position.set(0, 1.56, -0.12);
    this.interiorGroup.add(roofHeader);

    // Subtle windshield top sun-tint band
    const sunBand = new THREE.Mesh(
      new THREE.PlaneGeometry(1.56, 0.14),
      new THREE.MeshBasicMaterial({
        color: 0x090f1a,
        transparent: true,
        opacity: 0.34,
        side: THREE.DoubleSide,
      })
    );
    sunBand.position.set(0, 1.48, -0.45);
    sunBand.rotation.x = 0.72;
    this.interiorGroup.add(sunBand);

    // Sun visors folded gently along top edge
    for (const vx of [-0.42, 0.42]) {
      const visor = new THREE.Mesh(new THREE.BoxGeometry(0.42, 0.025, 0.14), headlinerMat);
      visor.position.set(vx, 1.50, -0.34);
      visor.rotation.x = 0.18;
      this.interiorGroup.add(visor);
    }
  }

  buildMirrors() {
    const housingMat = new THREE.MeshStandardMaterial({
      color: 0x161b24,
      roughness: 0.35,
      metalness: 0.45,
    });

    const paintHousingMat = new THREE.MeshStandardMaterial({
      color: 0x1d3557,
      roughness: 0.25,
      metalness: 0.65,
    });

    const createMirrorAssembly = (key, pos, rot, glassW, glassH, exterior) => {
      const group = new THREE.Group();
      group.position.set(pos[0], pos[1], pos[2]);
      group.rotation.set(rot[0], rot[1], rot[2]);

      // Outer sculpted bezel housing
      const bezel = new THREE.Mesh(
        new THREE.BoxGeometry(glassW + 0.028, glassH + 0.026, 0.036),
        exterior ? paintHousingMat : housingMat
      );
      bezel.position.z = -0.02;
      group.add(bezel);

      // Inner dark recess frame
      const innerFrame = new THREE.Mesh(
        new THREE.BoxGeometry(glassW + 0.012, glassH + 0.012, 0.01),
        housingMat
      );
      innerFrame.position.z = -0.004;
      group.add(innerFrame);

      // Reflective glass surface (texture will be assigned by MirrorSystem)
      const glassMat = new THREE.MeshBasicMaterial({
        color: 0xeaf2ff,
        toneMapped: false,
      });
      const glassGeo = new THREE.PlaneGeometry(glassW, glassH);
      // Flip U coordinates horizontally so rear camera renders match real optical mirror reflection
      const uvAttr = glassGeo.attributes.uv;
      for (let i = 0; i < uvAttr.count; i++) {
        uvAttr.setX(i, 1 - uvAttr.getX(i));
      }
      uvAttr.needsUpdate = true;
      const glass = new THREE.Mesh(glassGeo, glassMat);
      glass.position.z = 0.002;
      group.add(glass);

      // Support arm
      if (exterior) {
        const side = pos[0] < 0 ? -1 : 1;
        const arm = new THREE.Mesh(new THREE.BoxGeometry(0.11, 0.032, 0.045), housingMat);
        arm.position.set(-side * (glassW * 0.5 + 0.04), -0.03, -0.01);
        group.add(arm);

        // Amber mirror-mounted turn signal strip
        const sigMat = new THREE.MeshBasicMaterial({ color: 0x3b2606 });
        const sigMesh = new THREE.Mesh(new THREE.BoxGeometry(0.055, 0.011, 0.012), sigMat);
        sigMesh.position.set(side * (glassW * 0.32), -glassH * 0.5 - 0.006, 0.004);
        group.add(sigMesh);
        if (side < 0) this.signalIndicatorMeshLeft = sigMesh;
        else this.signalIndicatorMeshRight = sigMesh;
      } else {
        const stem = new THREE.Mesh(new THREE.CylinderGeometry(0.01, 0.012, 0.09, 10), housingMat);
        stem.position.set(0, glassH * 0.5 + 0.04, -0.015);
        group.add(stem);
      }

      this.interiorGroup.add(group);
      this.mirrorPlanes[key] = glass;
      this.mirrorMounts[key] = group;
    };

    // Left Side Mirror — ergonomically positioned outside left A-pillar
    createMirrorAssembly('left', [-0.92, 1.045, -0.72], [0.0, 0.34, 0.0], 0.20, 0.115, true);

    // Right Side Mirror — positioned so it stays clearly inside 16:9 driver FOV
    createMirrorAssembly('right', [0.76, 1.045, -0.98], [0.0, -0.42, 0.0], 0.21, 0.115, true);

    // Center Interior Rearview Mirror — mounted top-center of windshield
    createMirrorAssembly('center', [0.02, 1.415, -0.48], [0.06, -0.16, 0.0], 0.27, 0.075, false);
  }

  buildWipers() {
    const wiperMat = new THREE.MeshStandardMaterial({
      color: 0x0b0e14,
      roughness: 0.5,
      metalness: 0.3,
    });

    const createWiper = (pivotX) => {
      const pivot = new THREE.Group();
      pivot.position.set(pivotX, 0.935, -1.04);
      pivot.rotation.x = 0.72; // Aligned along windshield slope

      const arm = new THREE.Mesh(new THREE.BoxGeometry(0.46, 0.012, 0.012), wiperMat);
      arm.position.set(0.23, 0, 0);
      pivot.add(arm);

      const blade = new THREE.Mesh(new THREE.BoxGeometry(0.42, 0.016, 0.008), wiperMat);
      blade.position.set(0.32, 0.012, 0.004);
      pivot.add(blade);

      this.interiorGroup.add(pivot);
      return pivot;
    };

    this.leftWiperPivot = createWiper(-0.62);
    this.rightWiperPivot = createWiper(-0.04);
  }

  buildExteriorLights() {
    // Real Three.js SpotLights for functional Low Beam & High Beam illumination
    const makeBeam = (xPos) => {
      const light = new THREE.SpotLight(0xf6faff, 0, 125, Math.PI * 0.25, 0.55, 1.35);
      light.position.set(xPos, 0.72, -2.2);
      const target = new THREE.Object3D();
      target.position.set(xPos * 0.8, 0.0, -34);
      this.chassisGroup.add(light);
      this.chassisGroup.add(target);
      light.target = target;

      // Subtle volumetric glow cone for visible headlight feedback
      const coneGeo = new THREE.ConeGeometry(2.8, 22, 16, 1, true);
      coneGeo.translate(0, -11, 0);
      coneGeo.rotateX(Math.PI * 0.5);
      const coneMat = new THREE.MeshBasicMaterial({
        color: 0xeef6ff,
        transparent: true,
        opacity: 0,
        depthWrite: false,
        blending: THREE.AdditiveBlending,
        side: THREE.DoubleSide,
      });
      const cone = new THREE.Mesh(coneGeo, coneMat);
      cone.position.set(xPos, 0.66, -2.25);
      this.chassisGroup.add(cone);
      this.beamCones.push(cone);

      return { light, target };
    };

    const left = makeBeam(-0.7);
    const right = makeBeam(0.7);
    this.headlightLeft = left.light;
    this.headlightTargetLeft = left.target;
    this.headlightRight = right.light;
    this.headlightTargetRight = right.target;

    // Exterior Amber Signal PointLights (visibly illuminates roadside/hood when blinking)
    this.signalLightLeft = new THREE.PointLight(0xff9900, 0, 10, 2);
    this.signalLightLeft.position.set(-0.98, 0.78, -2.15);
    this.chassisGroup.add(this.signalLightLeft);

    this.signalLightRight = new THREE.PointLight(0xff9900, 0, 10, 2);
    this.signalLightRight.position.set(0.98, 0.78, -2.15);
    this.chassisGroup.add(this.signalLightRight);
  }

  toggleLeftSignal() {
    this.hazard = false;
    this.leftSignal = !this.leftSignal;
    if (this.leftSignal) {
      this.rightSignal = false;
      this.blinkTimer = 0;
      this.blinkOn = true;
    }
  }

  toggleRightSignal() {
    this.hazard = false;
    this.rightSignal = !this.rightSignal;
    if (this.rightSignal) {
      this.leftSignal = false;
      this.blinkTimer = 0;
      this.blinkOn = true;
    }
  }

  toggleHazard() {
    this.hazard = !this.hazard;
    if (this.hazard) {
      this.leftSignal = false;
      this.rightSignal = false;
      this.blinkTimer = 0;
      this.blinkOn = true;
    }
  }

  cycleHeadlights() {
    this.headlightMode = (this.headlightMode + 1) % 3;
    this.applyHeadlightState();
    return this.headlightMode;
  }

  applyHeadlightState() {
    const mode = this.headlightMode;
    if (mode === 0) {
      this.headlightLeft.intensity = 0;
      this.headlightRight.intensity = 0;
      this.beamCones.forEach((c) => (c.material.opacity = 0));
    } else if (mode === 1) {
      // Low Beam (Kisa Far)
      this.headlightLeft.intensity = 42;
      this.headlightRight.intensity = 42;
      this.headlightLeft.distance = 90;
      this.headlightRight.distance = 90;
      this.headlightLeft.angle = Math.PI * 0.24;
      this.headlightRight.angle = Math.PI * 0.24;
      this.headlightTargetLeft.position.set(-0.55, -0.35, -28);
      this.headlightTargetRight.position.set(0.55, -0.35, -28);
      this.beamCones.forEach((c) => {
        c.material.opacity = 0.045;
        c.scale.set(0.85, 0.85, 0.85);
      });
    } else {
      // High Beam (Uzun Far)
      this.headlightLeft.intensity = 95;
      this.headlightRight.intensity = 95;
      this.headlightLeft.distance = 175;
      this.headlightRight.distance = 175;
      this.headlightLeft.angle = Math.PI * 0.29;
      this.headlightRight.angle = Math.PI * 0.29;
      this.headlightTargetLeft.position.set(-0.35, 0.25, -62);
      this.headlightTargetRight.position.set(0.35, 0.25, -62);
      this.beamCones.forEach((c) => {
        c.material.opacity = 0.095;
        c.scale.set(1.15, 1.15, 1.45);
      });
    }
  }

  cycleWipers() {
    this.wiperMode = (this.wiperMode + 1) % 3;
    return this.wiperMode;
  }

  setInteriorVisible(visible) {
    this.interiorGroup.visible = visible;
  }

  /**
   * Synchronizes 3D vehicle transform, steering wheel, blinkers, wipers, and dashboard.
   * Returns { relayClick: boolean } so AudioManager plays authentic turn-signal clicks.
   */
  update(dt, physics, lightingMode) {
    this.elapsedTime += dt;

    // 1. Transform root to physical position & yaw
    this.root.position.set(physics.x, 0, physics.z);
    this.root.rotation.y = physics.yaw;

    // Subtle chassis pitch & roll suspension movement
    this.chassisGroup.rotation.x = physics.pitch;
    this.chassisGroup.rotation.z = -physics.roll;

    // 2. Steering Wheel 1:1 visual sync
    // steerNormalized in [-1 (left) .. +1 (right)] -> rotate around Z by negative angle
    const maxWheelVisualRad = Math.PI * 1.15; // ~207 degrees each way (414 deg lock-to-lock)
    if (this.steeringWheelPivot) {
      this.steeringWheelPivot.rotation.z = -physics.steerNormalized * maxWheelVisualRad;
    }

    // 3. Turn Signal & Hazard Blinker Cycle (1.35 Hz standard automotive relay)
    const anySignal = this.leftSignal || this.rightSignal || this.hazard;
    let relayClick = false;
    if (anySignal) {
      this.blinkTimer += dt;
      if (this.blinkTimer >= 0.37) {
        this.blinkTimer -= 0.37;
        this.blinkOn = !this.blinkOn;
        relayClick = true;
      }
    } else {
      this.blinkOn = false;
      this.blinkTimer = 0;
    }

    const leftActive = (this.leftSignal || this.hazard) && this.blinkOn;
    const rightActive = (this.rightSignal || this.hazard) && this.blinkOn;

    const signalIntensity = lightingMode === 'night' ? 8.5 : 4.2;
    this.signalLightLeft.intensity = leftActive ? signalIntensity : 0;
    this.signalLightRight.intensity = rightActive ? signalIntensity : 0;

    if (this.signalIndicatorMeshLeft) {
      this.signalIndicatorMeshLeft.material.color.setHex(leftActive ? 0xffaa00 : 0x3b2606);
    }
    if (this.signalIndicatorMeshRight) {
      this.signalIndicatorMeshRight.material.color.setHex(rightActive ? 0xffaa00 : 0x3b2606);
    }

    // 4. Windshield Wipers Animation
    if (this.wiperMode > 0) {
      const speed = this.wiperMode === 1 ? 2.4 : 4.6;
      this.wiperPhase += dt * speed;
      const sweep = (1 - Math.cos(this.wiperPhase)) * 0.5; // 0..1 smooth sinusoidal sweep
      const angle = sweep * 1.38;
      this.leftWiperPivot.rotation.z = angle;
      this.rightWiperPivot.rotation.z = angle;
      this.rainClearFactor = Math.min(1, this.rainClearFactor + dt * 0.8);
    } else {
      // Return smoothly to parked position
      this.leftWiperPivot.rotation.z *= Math.exp(-8 * dt);
      this.rightWiperPivot.rotation.z *= Math.exp(-8 * dt);
      this.wiperPhase = 0;
      this.rainClearFactor = Math.max(0, this.rainClearFactor - dt * 0.2);
    }

    // 5. Update Instrument Cluster & Center Infotainment Screen
    this.dashboard.update(
      {
        speedKmh: physics.getSpeedKmh(),
        rpm: physics.rpm,
        gearLabel: physics.getGearLabel(),
        odometerKm: physics.odometerKm,
        fuelPercent: physics.getFuelPercent(),
        leftSignalOn: leftActive,
        rightSignalOn: rightActive,
        hazardOn: this.hazard && this.blinkOn,
        headlightMode: this.headlightMode,
        handbrakeActive: physics.handbrake > 0.5,
        heavyBrake: physics.brake > 0.7,
        damage: physics.damage,
        seatbeltWarning: this.elapsedTime < 3.5,
      },
      this.elapsedTime
    );

    this.updateInfotainment(physics, lightingMode);

    return {
      relayClick,
      leftActive,
      rightActive,
      hazardActive: this.hazard && this.blinkOn,
    };
  }

  updateInfotainment(physics, lightingMode) {
    if (this.elapsedTime - this.lastInfoDraw < 0.15) return;
    this.lastInfoDraw = this.elapsedTime;

    const ctx = this.infotainmentCtx;
    const w = this.infotainmentCanvas.width;
    const h = this.infotainmentCanvas.height;

    ctx.fillStyle = '#0b1220';
    ctx.fillRect(0, 0, w, h);

    // Top status strip
    ctx.fillStyle = '#17253d';
    ctx.fillRect(0, 0, w, 42);
    ctx.fillStyle = '#93c5fd';
    ctx.font = '700 20px sans-serif';
    ctx.textAlign = 'left';
    ctx.fillText('E-80 OTOYOL NAV', 18, 28);

    ctx.fillStyle = '#e2e8f0';
    ctx.textAlign = 'right';
    const modeName = lightingMode === 'night' ? 'GECE' : lightingMode === 'sunset' ? 'AKŞAM' : 'GÜNDÜZ';
    ctx.fillText(modeName, w - 18, 28);

    // Mini 3-lane schematic on left half
    const roadX = 48;
    const roadW = 150;
    ctx.fillStyle = '#1f2937';
    ctx.fillRect(roadX, 60, roadW, 200);
    ctx.strokeStyle = 'rgba(255,255,255,0.45)';
    ctx.lineWidth = 3;
    ctx.setLineDash([12, 12]);
    ctx.beginPath();
    ctx.moveTo(roadX + 50, 60);
    ctx.lineTo(roadX + 50, 260);
    ctx.moveTo(roadX + 100, 60);
    ctx.lineTo(roadX + 100, 260);
    ctx.stroke();
    ctx.setLineDash([]);

    // Player lane marker dot
    const laneNorm = Math.max(-1, Math.min(1, physics.x / 5.4));
    const dotX = roadX + roadW * 0.5 + laneNorm * (roadW * 0.42);
    ctx.fillStyle = '#3b82f6';
    ctx.beginPath();
    ctx.moveTo(dotX, 175);
    ctx.lineTo(dotX - 12, 205);
    ctx.lineTo(dotX + 12, 205);
    ctx.closePath();
    ctx.fill();

    // Right half trip info
    ctx.textAlign = 'left';
    ctx.fillStyle = '#94a3b8';
    ctx.font = '600 18px sans-serif';
    ctx.fillText('MESAFE', 238, 92);
    ctx.fillStyle = '#f8fafc';
    ctx.font = '800 32px sans-serif';
    ctx.fillText(`${(physics.tripDistanceMeters / 1000).toFixed(2)} km`, 238, 128);

    ctx.fillStyle = '#94a3b8';
    ctx.font = '600 18px sans-serif';
    ctx.fillText('ARAÇ SAĞLIĞI', 238, 178);
    const health = Math.max(0, Math.round(100 - physics.damage));
    ctx.fillStyle = health > 60 ? '#34d399' : health > 30 ? '#fbbf24' : '#f87171';
    ctx.font = '800 32px sans-serif';
    ctx.fillText(`${health}%`, 238, 214);

    ctx.fillStyle = '#60a5fa';
    ctx.font = '600 17px sans-serif';
    const lightTxt = this.headlightMode === 2 ? 'UZUN FAR' : this.headlightMode === 1 ? 'KISA FAR' : 'FAR KAPALI';
    ctx.fillText(lightTxt, 238, 254);

    this.infotainmentTex.needsUpdate = true;
  }

  dispose() {
    this.dashboard.dispose();
    if (this.infotainmentTex) this.infotainmentTex.dispose();
  }
}
