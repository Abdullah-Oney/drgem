import * as THREE from 'three';

function createCanvas(width, height) {
  const canvas = document.createElement('canvas');
  canvas.width = width;
  canvas.height = height;
  return canvas;
}

export class ProceduralTextures {
  constructor() {
    this.cache = new Map();
  }

  getRoadTextures() {
    if (this.cache.has('road')) return this.cache.get('road');

    const w = 1024;
    const h = 1024;
    const albedoCanvas = createCanvas(w, h);
    const ctx = albedoCanvas.getContext('2d');

    const bumpCanvas = createCanvas(w, h);
    const bctx = bumpCanvas.getContext('2d');

    // Base dark asphalt
    ctx.fillStyle = '#252930';
    ctx.fillRect(0, 0, w, h);

    bctx.fillStyle = '#808080';
    bctx.fillRect(0, 0, w, h);

    // Subtle aggregate grain + micro variations
    const imgData = ctx.getImageData(0, 0, w, h);
    const bumpData = bctx.getImageData(0, 0, w, h);
    const data = imgData.data;
    const bdata = bumpData.data;

    let seed = 1337;
    const rand = () => {
      seed = (seed * 16807) % 2147483647;
      return (seed - 1) / 2147483646;
    };

    for (let i = 0; i < data.length; i += 4) {
      const n = (rand() - 0.5) * 24;
      const g = (rand() - 0.5) * 44;
      data[i] = Math.max(12, Math.min(255, data[i] + n));
      data[i + 1] = Math.max(14, Math.min(255, data[i + 1] + n));
      data[i + 2] = Math.max(18, Math.min(255, data[i + 2] + n));

      const bv = Math.max(0, Math.min(255, 128 + g));
      bdata[i] = bv;
      bdata[i + 1] = bv;
      bdata[i + 2] = bv;
      bdata[i + 3] = 255;
    }
    ctx.putImageData(imgData, 0, 0);
    bctx.putImageData(bumpData, 0, 0);

    // Road spans X from -7.0 to +8.2 (total width = 15.2m)
    // Helper: world X -> canvas U pixel
    const roadMinX = -7.0;
    const roadWidth = 15.2;
    const xToPx = (wx) => ((wx - roadMinX) / roadWidth) * w;

    // Subtle darker tire-wear tracks in the 3 lanes (-3.6, 0.0, +3.6)
    const lanes = [-3.6, 0.0, 3.6];
    for (const lx of lanes) {
      for (const offset of [-0.78, 0.78]) {
        const px = xToPx(lx + offset);
        const grad = ctx.createLinearGradient(px - 28, 0, px + 28, 0);
        grad.addColorStop(0, 'rgba(10, 12, 16, 0)');
        grad.addColorStop(0.5, 'rgba(10, 12, 16, 0.28)');
        grad.addColorStop(1, 'rgba(10, 12, 16, 0)');
        ctx.fillStyle = grad;
        ctx.fillRect(px - 28, 0, 56, h);
      }
    }

    // Emergency shoulder slightly lighter weathered asphalt
    const rightShoulderStart = xToPx(5.45);
    ctx.fillStyle = 'rgba(255, 255, 255, 0.035)';
    ctx.fillRect(rightShoulderStart, 0, w - rightShoulderStart, h);

    // Left solid yellow/white highway edge line at x = -5.4
    ctx.fillStyle = '#e5b93c';
    ctx.fillRect(xToPx(-5.48), 0, 10, h);

    // Right solid white edge line at x = +5.4
    ctx.fillStyle = '#e8edf2';
    ctx.fillRect(xToPx(5.36), 0, 11, h);

    // Rumble strip notches just outside right edge line (x = +5.65)
    const rumbleX = xToPx(5.68);
    ctx.fillStyle = 'rgba(15, 18, 22, 0.65)';
    bctx.fillStyle = '#303030';
    for (let y = 0; y < h; y += 24) {
      ctx.fillRect(rumbleX, y, 16, 10);
      bctx.fillRect(rumbleX, y, 16, 10);
    }

    // Dashed lane dividers at x = -1.8 and x = +1.8
    ctx.fillStyle = '#edf2f7';
    const dashDividers = [-1.8, 1.8];
    const dashCount = 4;
    const dashStep = h / dashCount;
    const dashLen = dashStep * 0.44;
    for (const dx of dashDividers) {
      const px = xToPx(dx) - 5;
      for (let i = 0; i < dashCount; i++) {
        const y0 = i * dashStep + 22;
        ctx.fillRect(px, y0, 10, dashLen);
      }
    }

    const albedo = new THREE.CanvasTexture(albedoCanvas);
    albedo.colorSpace = THREE.SRGBColorSpace;
    albedo.wrapS = THREE.ClampToEdgeWrapping;
    albedo.wrapT = THREE.RepeatWrapping;
    albedo.repeat.set(1, 2);
    albedo.anisotropy = 8;

    const bump = new THREE.CanvasTexture(bumpCanvas);
    bump.wrapS = THREE.ClampToEdgeWrapping;
    bump.wrapT = THREE.RepeatWrapping;
    bump.repeat.set(1, 2);
    bump.anisotropy = 4;

    const result = { albedo, bump };
    this.cache.set('road', result);
    return result;
  }

  getLeatherBumpTexture() {
    if (this.cache.has('leather')) return this.cache.get('leather');
    const s = 256;
    const canvas = createCanvas(s, s);
    const ctx = canvas.getContext('2d');
    ctx.fillStyle = '#787878';
    ctx.fillRect(0, 0, s, s);

    let seed = 4201;
    const rand = () => {
      seed = (seed * 16807) % 2147483647;
      return (seed - 1) / 2147483646;
    };

    for (let i = 0; i < 4200; i++) {
      const x = rand() * s;
      const y = rand() * s;
      const r = 1 + rand() * 2.1;
      const shade = Math.floor(95 + rand() * 65);
      ctx.fillStyle = `rgb(${shade},${shade},${shade})`;
      ctx.beginPath();
      ctx.arc(x, y, r, 0, Math.PI * 2);
      ctx.fill();
    }

    const tex = new THREE.CanvasTexture(canvas);
    tex.wrapS = THREE.RepeatWrapping;
    tex.wrapT = THREE.RepeatWrapping;
    tex.repeat.set(6, 6);
    this.cache.set('leather', tex);
    return tex;
  }

  getCarbonTexture() {
    if (this.cache.has('carbon')) return this.cache.get('carbon');
    const s = 128;
    const canvas = createCanvas(s, s);
    const ctx = canvas.getContext('2d');
    ctx.fillStyle = '#181c22';
    ctx.fillRect(0, 0, s, s);

    const step = 16;
    for (let y = 0; y < s; y += step) {
      for (let x = 0; x < s; x += step) {
        const alt = ((x + y) / step) % 2 === 0;
        ctx.fillStyle = alt ? '#232933' : '#13161c';
        ctx.fillRect(x, y, step / 2, step);
        ctx.fillStyle = alt ? '#1b2029' : '#282f3a';
        ctx.fillRect(x + step / 2, y, step / 2, step);
      }
    }

    const tex = new THREE.CanvasTexture(canvas);
    tex.colorSpace = THREE.SRGBColorSpace;
    tex.wrapS = THREE.RepeatWrapping;
    tex.wrapT = THREE.RepeatWrapping;
    tex.repeat.set(8, 3);
    this.cache.set('carbon', tex);
    return tex;
  }

  getConcreteTexture() {
    if (this.cache.has('concrete')) return this.cache.get('concrete');
    const s = 256;
    const canvas = createCanvas(s, s);
    const ctx = canvas.getContext('2d');
    ctx.fillStyle = '#8d9299';
    ctx.fillRect(0, 0, s, s);

    let seed = 8812;
    const rand = () => {
      seed = (seed * 16807) % 2147483647;
      return (seed - 1) / 2147483646;
    };

    for (let i = 0; i < 2400; i++) {
      const x = rand() * s;
      const y = rand() * s;
      const v = Math.floor(115 + rand() * 55);
      ctx.fillStyle = `rgba(${v},${v},${v},0.35)`;
      ctx.fillRect(x, y, 2 + rand() * 4, 2 + rand() * 4);
    }

    // Expansion joint line
    ctx.fillStyle = 'rgba(40,44,48,0.45)';
    ctx.fillRect(0, 0, 3, s);

    const tex = new THREE.CanvasTexture(canvas);
    tex.colorSpace = THREE.SRGBColorSpace;
    tex.wrapS = THREE.RepeatWrapping;
    tex.wrapT = THREE.RepeatWrapping;
    tex.repeat.set(10, 1);
    this.cache.set('concrete', tex);
    return tex;
  }

  createGantrySignTexture(title, subtitle, routeCode = 'O-4 / E-80', speedLimit = '120') {
    const w = 1024;
    const h = 256;
    const canvas = createCanvas(w, h);
    const ctx = canvas.getContext('2d');

    // Turkish motorway green background
    ctx.fillStyle = '#0d5e37';
    ctx.fillRect(0, 0, w, h);

    // Outer white border
    ctx.strokeStyle = '#f8fafc';
    ctx.lineWidth = 10;
    ctx.strokeRect(14, 14, w - 28, h - 28);

    // Route badge (orange/amber O-4 pill)
    ctx.fillStyle = '#e07a14';
    ctx.fillRect(42, 38, 190, 56);
    ctx.strokeStyle = '#ffffff';
    ctx.lineWidth = 4;
    ctx.strokeRect(42, 38, 190, 56);
    ctx.fillStyle = '#ffffff';
    ctx.font = 'bold 30px sans-serif';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText(routeCode, 137, 67);

    // City / Destination text
    ctx.textAlign = 'left';
    ctx.fillStyle = '#ffffff';
    ctx.font = 'bold 58px sans-serif';
    ctx.fillText(title, 260, 82);

    ctx.fillStyle = '#d1fae5';
    ctx.font = '600 32px sans-serif';
    ctx.fillText(subtitle, 260, 136);

    // Speed limit circle on right
    ctx.beginPath();
    ctx.arc(w - 110, 108, 56, 0, Math.PI * 2);
    ctx.fillStyle = '#ffffff';
    ctx.fill();
    ctx.lineWidth = 12;
    ctx.strokeStyle = '#dc2626';
    ctx.stroke();
    ctx.fillStyle = '#111827';
    ctx.font = 'bold 42px sans-serif';
    ctx.textAlign = 'center';
    ctx.fillText(speedLimit, w - 110, 111);

    // Downward lane arrows across bottom
    ctx.fillStyle = '#ffffff';
    const arrowXs = [210, 512, 790];
    for (const ax of arrowXs) {
      ctx.fillRect(ax - 7, 174, 14, 34);
      ctx.beginPath();
      ctx.moveTo(ax - 22, 204);
      ctx.lineTo(ax + 22, 204);
      ctx.lineTo(ax, 232);
      ctx.closePath();
      ctx.fill();
    }

    const tex = new THREE.CanvasTexture(canvas);
    tex.colorSpace = THREE.SRGBColorSpace;
    tex.anisotropy = 4;
    return tex;
  }

  createLicensePlateTexture(plateText = '34 HDP 01') {
    const canvas = createCanvas(256, 64);
    const ctx = canvas.getContext('2d');
    ctx.fillStyle = '#f8fafc';
    ctx.fillRect(0, 0, 256, 64);
    ctx.fillStyle = '#1d4ed8';
    ctx.fillRect(0, 0, 34, 64);
    ctx.fillStyle = '#ffffff';
    ctx.font = 'bold 16px sans-serif';
    ctx.textAlign = 'center';
    ctx.fillText('TR', 17, 44);

    ctx.strokeStyle = '#111827';
    ctx.lineWidth = 4;
    ctx.strokeRect(2, 2, 252, 60);

    ctx.fillStyle = '#111827';
    ctx.font = 'bold 34px monospace';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText(plateText, 145, 34);

    const tex = new THREE.CanvasTexture(canvas);
    tex.colorSpace = THREE.SRGBColorSpace;
    return tex;
  }

  createEnvironmentTexture(renderer, skyTopHex, skyHorizonHex) {
    const canvas = createCanvas(512, 256);
    const ctx = canvas.getContext('2d');
    const grad = ctx.createLinearGradient(0, 0, 0, 256);
    const topColor = new THREE.Color(skyTopHex);
    const horColor = new THREE.Color(skyHorizonHex);
    grad.addColorStop(0, '#' + topColor.getHexString());
    grad.addColorStop(0.52, '#' + horColor.getHexString());
    grad.addColorStop(0.56, '#39404a');
    grad.addColorStop(1, '#181c22');
    ctx.fillStyle = grad;
    ctx.fillRect(0, 0, 512, 256);

    const equirect = new THREE.CanvasTexture(canvas);
    equirect.mapping = THREE.EquirectangularReflectionMapping;
    equirect.colorSpace = THREE.SRGBColorSpace;

    const pmrem = new THREE.PMREMGenerator(renderer);
    pmrem.compileEquirectangularShader();
    const envRT = pmrem.fromEquirectangular(equirect);
    equirect.dispose();
    pmrem.dispose();
    return envRT;
  }

  dispose() {
    for (const val of this.cache.values()) {
      if (val && val.dispose) {
        val.dispose();
      } else if (val && typeof val === 'object') {
        Object.values(val).forEach((t) => t && t.dispose && t.dispose());
      }
    }
    this.cache.clear();
  }
}
