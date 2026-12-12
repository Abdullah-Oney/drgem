import * as THREE from 'three';
import { HIGHWAY_CONFIG, LIGHTING_THEMES } from '../game/Config.js';

export class HighwayManager {
  constructor(scene, textures) {
    this.scene = scene;
    this.textures = textures;
    this.group = new THREE.Group();
    this.scene.add(this.group);

    this.segments = [];
    this.lampBulbs = [];
    this.skyMesh = null;
    this.sunMesh = null;
    this.distantMountains = null;

    this.buildSkyAndBackdrop();
    this.buildSegments();
  }

  buildSkyAndBackdrop() {
    // Smooth vertical-gradient sky dome
    const skyGeo = new THREE.SphereGeometry(520, 24, 16);
    const skyMat = new THREE.ShaderMaterial({
      side: THREE.BackSide,
      depthWrite: false,
      uniforms: {
        topColor: { value: new THREE.Color(LIGHTING_THEMES.day.skyTop) },
        horizonColor: { value: new THREE.Color(LIGHTING_THEMES.day.skyHorizon) },
        bottomColor: { value: new THREE.Color(0x2d3748) },
      },
      vertexShader: `
        varying vec3 vWorldPos;
        void main() {
          vec4 wp = modelMatrix * vec4(position, 1.0);
          vWorldPos = position;
          gl_Position = projectionMatrix * viewMatrix * wp;
        }
      `,
      fragmentShader: `
        uniform vec3 topColor;
        uniform vec3 horizonColor;
        uniform vec3 bottomColor;
        varying vec3 vWorldPos;
        void main() {
          float h = normalize(vWorldPos).y;
          vec3 col = h >= 0.0
            ? mix(horizonColor, topColor, pow(max(h, 0.0), 0.55))
            : mix(horizonColor, bottomColor, pow(min(-h * 2.5, 1.0), 0.8));
          gl_FragColor = vec4(col, 1.0);
        }
      `,
    });
    this.skyMesh = new THREE.Mesh(skyGeo, skyMat);
    this.scene.add(this.skyMesh);

    // Sun disc
    this.sunMesh = new THREE.Mesh(
      new THREE.SphereGeometry(14, 16, 16),
      new THREE.MeshBasicMaterial({ color: 0xfff7dc, fog: false })
    );
    this.scene.add(this.sunMesh);

    // Distant silhouette mountain ring moving with player Z for horizon depth
    this.distantMountains = new THREE.Group();
    const mountainMat = new THREE.MeshStandardMaterial({
      color: 0x3b4d5e,
      roughness: 0.95,
      metalness: 0.0,
    });
    const peaks = [
      [-180, -320, 140, 58],
      [-55, -360, 190, 76],
      [90, -340, 165, 64],
      [215, -310, 150, 52],
      [-230, -140, 120, 44],
      [240, -120, 130, 48],
    ];
    for (const [mx, mz, r, h] of peaks) {
      const cone = new THREE.Mesh(new THREE.ConeGeometry(r, h, 7), mountainMat);
      cone.position.set(mx, h * 0.45 - 6, mz);
      this.distantMountains.add(cone);
    }
    this.scene.add(this.distantMountains);
  }

  buildSegments() {
    const roadTex = this.textures.getRoadTextures();
    const concreteTex = this.textures.getConcreteTexture();

    const segLen = HIGHWAY_CONFIG.segmentLength;
    const roadWidth = 15.2; // Spans X from -7.0 to +8.2 (center X = +0.6)
    const roadCenterX = 0.6;

    // Shared materials (low draw-call / memory overhead)
    const asphaltMat = new THREE.MeshStandardMaterial({
      map: roadTex.albedo,
      bumpMap: roadTex.bump,
      bumpScale: 0.04,
      roughness: 0.84,
      metalness: 0.05,
    });

    const concreteMat = new THREE.MeshStandardMaterial({
      map: concreteTex,
      roughness: 0.9,
      metalness: 0.05,
    });

    const guardrailMat = new THREE.MeshStandardMaterial({
      color: 0x9aa4b0,
      roughness: 0.42,
      metalness: 0.72,
    });

    const postMat = new THREE.MeshStandardMaterial({
      color: 0x5c6672,
      roughness: 0.55,
      metalness: 0.65,
    });

    const grassMat = new THREE.MeshStandardMaterial({
      color: 0x365437,
      roughness: 0.96,
      metalness: 0.0,
    });

    const shoulderGravelMat = new THREE.MeshStandardMaterial({
      color: 0x575b5e,
      roughness: 0.95,
      metalness: 0.0,
    });

    const trunkMat = new THREE.MeshStandardMaterial({ color: 0x4b382a, roughness: 0.9 });
    const foliageMat1 = new THREE.MeshStandardMaterial({ color: 0x264d2b, roughness: 0.88 });
    const foliageMat2 = new THREE.MeshStandardMaterial({ color: 0x356838, roughness: 0.88 });

    const reflectorAmberMat = new THREE.MeshBasicMaterial({ color: 0xf59e0b });
    const reflectorWhiteMat = new THREE.MeshBasicMaterial({ color: 0xf8fafc });

    const lampPoleMat = new THREE.MeshStandardMaterial({
      color: 0x737d8c,
      roughness: 0.38,
      metalness: 0.78,
    });

    const gantrySignSpecs = [
      { title: 'İSTANBUL', subtitle: 'BOĞAZİÇİ • KUZEY MARMARA', route: 'O-4 / E-80', speed: '120' },
      { title: 'ANKARA', subtitle: 'İZMİT • SAKARYA • BOLU', route: 'O-4 / E-80', speed: '120' },
      { title: 'OTOYOL ÇIKIŞI', subtitle: 'DİNLENME TESİSİ 2 KM', route: 'E-80', speed: '120' },
    ];

    // Shared geometries
    const roadGeo = new THREE.PlaneGeometry(roadWidth, segLen);
    roadGeo.rotateX(-Math.PI * 0.5);

    const groundGeo = new THREE.PlaneGeometry(140, segLen);
    groundGeo.rotateX(-Math.PI * 0.5);

    const gravelGeo = new THREE.PlaneGeometry(4.5, segLen);
    gravelGeo.rotateX(-Math.PI * 0.5);

    const jerseyBaseGeo = new THREE.BoxGeometry(0.68, 0.95, segLen);
    const jerseyTopGeo = new THREE.BoxGeometry(0.36, 0.32, segLen);
    const guardrailBeamGeo = new THREE.BoxGeometry(0.14, 0.34, segLen);
    const postGeo = new THREE.BoxGeometry(0.12, 0.85, 0.12);
    const reflectorGeo = new THREE.BoxGeometry(0.06, 0.14, 0.14);

    const lampPostGeo = new THREE.CylinderGeometry(0.09, 0.14, 9.2, 8);
    const lampArmGeo = new THREE.BoxGeometry(2.6, 0.12, 0.12);
    const lampFixtureGeo = new THREE.BoxGeometry(0.75, 0.14, 0.36);

    const trunkGeo = new THREE.CylinderGeometry(0.24, 0.36, 2.8, 6);
    const crownConeGeo = new THREE.ConeGeometry(2.3, 6.4, 7);
    const crownRoundGeo = new THREE.DodecahedronGeometry(2.4, 0);

    for (let i = 0; i < HIGHWAY_CONFIG.segmentCount; i++) {
      const seg = new THREE.Group();
      const zCenter = (HIGHWAY_CONFIG.behindSegments - i) * segLen;
      seg.position.set(0, 0, zCenter);

      // 1. Main 3-lane Asphalt Surface
      const roadMesh = new THREE.Mesh(roadGeo, asphaltMat);
      roadMesh.position.set(roadCenterX, 0, 0);
      roadMesh.receiveShadow = true;
      seg.add(roadMesh);

      // 2. Roadside terrain embankments (left & right)
      const leftGround = new THREE.Mesh(groundGeo, grassMat);
      leftGround.position.set(-79, -0.08, 0);
      leftGround.receiveShadow = true;
      seg.add(leftGround);

      const rightGround = new THREE.Mesh(groundGeo, grassMat);
      rightGround.position.set(80, -0.08, 0);
      rightGround.receiveShadow = true;
      seg.add(rightGround);

      const rightGravel = new THREE.Mesh(gravelGeo, shoulderGravelMat);
      rightGravel.position.set(10.3, -0.03, 0);
      seg.add(rightGravel);

      // Parallel scenic opposite highway deck far to the left (beyond median) for visual realism
      const oppRoad = new THREE.Mesh(roadGeo, asphaltMat);
      oppRoad.position.set(-16.2, -0.02, 0);
      seg.add(oppRoad);

      // 3. Left Concrete New Jersey Median Barrier
      const jerseyBase = new THREE.Mesh(jerseyBaseGeo, concreteMat);
      jerseyBase.position.set(HIGHWAY_CONFIG.leftBarrierX - 0.35, 0.45, 0);
      jerseyBase.receiveShadow = true;
      jerseyBase.castShadow = true;
      seg.add(jerseyBase);

      const jerseyTop = new THREE.Mesh(jerseyTopGeo, concreteMat);
      jerseyTop.position.set(HIGHWAY_CONFIG.leftBarrierX - 0.35, 1.04, 0);
      seg.add(jerseyTop);

      // 4. Right Steel W-Beam Guardrail + Posts + Reflectors
      const rightRail = new THREE.Mesh(guardrailBeamGeo, guardrailMat);
      rightRail.position.set(HIGHWAY_CONFIG.rightBarrierX + 0.15, 0.68, 0);
      rightRail.castShadow = true;
      seg.add(rightRail);

      for (let zOff = -segLen * 0.5 + 3; zOff < segLen * 0.5; zOff += 6) {
        const post = new THREE.Mesh(postGeo, postMat);
        post.position.set(HIGHWAY_CONFIG.rightBarrierX + 0.25, 0.42, zOff);
        seg.add(post);

        if (Math.abs(zOff % 12) < 4) {
          const rRef = new THREE.Mesh(reflectorGeo, reflectorWhiteMat);
          rRef.position.set(HIGHWAY_CONFIG.rightBarrierX + 0.08, 0.88, zOff);
          seg.add(rRef);

          const lRef = new THREE.Mesh(reflectorGeo, reflectorAmberMat);
          lRef.position.set(HIGHWAY_CONFIG.leftBarrierX - 0.01, 0.96, zOff);
          seg.add(lRef);
        }
      }

      // 5. Highway Street Lamp Pole (on median and right edge, spaced cleanly)
      for (const lz of [-segLen * 0.25, segLen * 0.25]) {
        const pole = new THREE.Mesh(lampPostGeo, lampPoleMat);
        pole.position.set(HIGHWAY_CONFIG.leftBarrierX - 0.35, 4.6, lz);
        seg.add(pole);

        const arm = new THREE.Mesh(lampArmGeo, lampPoleMat);
        arm.position.set(HIGHWAY_CONFIG.leftBarrierX + 0.9, 9.1, lz);
        seg.add(arm);

        const bulbMat = new THREE.MeshStandardMaterial({
          color: 0xffedd5,
          emissive: 0xffc069,
          emissiveIntensity: 0.15,
          roughness: 0.2,
        });
        const fixture = new THREE.Mesh(lampFixtureGeo, bulbMat);
        fixture.position.set(HIGHWAY_CONFIG.leftBarrierX + 2.0, 9.0, lz);
        seg.add(fixture);
        this.lampBulbs.push(bulbMat);
      }

      // 6. Roadside Trees & Hills (deterministic pseudo-random placement)
      for (let t = 0; t < 7; t++) {
        const h1 = Math.sin((i * 19 + t * 37) * 1.7);
        const h2 = Math.cos((i * 23 + t * 41) * 2.1);
        const side = t % 2 === 0 ? 1 : -1;
        const treeX = side > 0 ? 15 + Math.abs(h1) * 32 : -26 - Math.abs(h1) * 30;
        const treeZ = -segLen * 0.45 + (t / 7) * segLen + h2 * 3;
        const scale = 0.8 + Math.abs(h2) * 0.7;

        const treeGroup = new THREE.Group();
        treeGroup.position.set(treeX, 0, treeZ);
        treeGroup.scale.setScalar(scale);

        const trunk = new THREE.Mesh(trunkGeo, trunkMat);
        trunk.position.y = 1.4;
        treeGroup.add(trunk);

        const isPine = (i + t) % 2 === 0;
        const crown = new THREE.Mesh(
          isPine ? crownConeGeo : crownRoundGeo,
          isPine ? foliageMat1 : foliageMat2
        );
        crown.position.y = isPine ? 5.2 : 4.2;
        treeGroup.add(crown);

        seg.add(treeGroup);
      }

      // 7. Periodic Overhead Highway Gantry Sign (every 4th segment)
      if (i % 4 === 2) {
        const spec = gantrySignSpecs[Math.floor(i / 4) % gantrySignSpecs.length];
        const signTex = this.textures.createGantrySignTexture(
          spec.title,
          spec.subtitle,
          spec.route,
          spec.speed
        );

        const gantry = new THREE.Group();
        const pillarGeo = new THREE.CylinderGeometry(0.24, 0.28, 7.6, 10);
        const leftPillar = new THREE.Mesh(pillarGeo, lampPoleMat);
        leftPillar.position.set(HIGHWAY_CONFIG.leftBarrierX - 0.35, 3.8, 0);
        gantry.add(leftPillar);

        const rightPillar = new THREE.Mesh(pillarGeo, lampPoleMat);
        rightPillar.position.set(HIGHWAY_CONFIG.rightBarrierX + 0.65, 3.8, 0);
        gantry.add(rightPillar);

        const truss = new THREE.Mesh(new THREE.BoxGeometry(16.2, 0.48, 0.42), lampPoleMat);
        truss.position.set(roadCenterX, 7.3, 0);
        gantry.add(truss);

        const signBoard = new THREE.Mesh(
          new THREE.BoxGeometry(11.6, 2.75, 0.16),
          [
            lampPoleMat,
            lampPoleMat,
            lampPoleMat,
            lampPoleMat,
            new THREE.MeshStandardMaterial({ map: signTex, roughness: 0.45, metalness: 0.1 }),
            lampPoleMat,
          ]
        );
        signBoard.position.set(roadCenterX - 0.3, 6.75, 0.28);
        gantry.add(signBoard);

        seg.add(gantry);
      }

      this.group.add(seg);
      this.segments.push(seg);
    }
  }

  applyLightingTheme(themeName) {
    const theme = LIGHTING_THEMES[themeName] || LIGHTING_THEMES.day;
    if (this.skyMesh) {
      this.skyMesh.material.uniforms.topColor.value.setHex(theme.skyTop);
      this.skyMesh.material.uniforms.horizonColor.value.setHex(theme.skyHorizon);
    }
    if (this.sunMesh) {
      this.sunMesh.material.color.setHex(theme.sunColor);
      this.sunMesh.visible = themeName !== 'night';
    }
    for (const mat of this.lampBulbs) {
      mat.emissiveIntensity = theme.lampGlow;
    }
  }

  /**
   * Seamlessly recycles segments behind the player to the front of the horizon.
   */
  update(playerZ, themeName = 'day') {
    const segLen = HIGHWAY_CONFIG.segmentLength;
    const totalLen = segLen * HIGHWAY_CONFIG.segmentCount;
    const recycleBehindLimit = playerZ + segLen * (HIGHWAY_CONFIG.behindSegments + 0.5);

    for (const seg of this.segments) {
      while (seg.position.z > recycleBehindLimit) {
        seg.position.z -= totalLen;
      }
      while (seg.position.z < recycleBehindLimit - totalLen) {
        seg.position.z += totalLen;
      }
    }

    // Keep sky dome, sun, and distant mountains centered on player Z
    if (this.skyMesh) {
      this.skyMesh.position.set(0, 0, playerZ);
    }
    if (this.distantMountains) {
      this.distantMountains.position.set(0, 0, playerZ);
    }
    if (this.sunMesh) {
      const theme = LIGHTING_THEMES[themeName] || LIGHTING_THEMES.day;
      this.sunMesh.position.set(
        theme.sunPos[0] * 1.9,
        theme.sunPos[1] * 1.9,
        playerZ + theme.sunPos[2] * 1.9
      );
    }
  }
}
