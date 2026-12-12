import * as THREE from 'three';

export class DashboardCanvas {
  constructor() {
    this.width = 1024;
    this.height = 384;
    this.canvas = document.createElement('canvas');
    this.canvas.width = this.width;
    this.canvas.height = this.height;
    this.ctx = this.canvas.getContext('2d');

    this.texture = new THREE.CanvasTexture(this.canvas);
    this.texture.colorSpace = THREE.SRGBColorSpace;
    this.texture.anisotropy = 4;
    this.lastDrawTime = 0;
  }

  update(state, elapsedSec) {
    // 30 Hz instrument refresh is crisp and lightweight
    if (elapsedSec - this.lastDrawTime < 0.032) return;
    this.lastDrawTime = elapsedSec;

    const ctx = this.ctx;
    const w = this.width;
    const h = this.height;

    // Deep matte-black OLED cluster background
    ctx.fillStyle = '#070a10';
    ctx.fillRect(0, 0, w, h);

    // Subtle radial cluster glow
    const bgGrad = ctx.createRadialGradient(w * 0.5, h * 0.55, 40, w * 0.5, h * 0.5, 480);
    bgGrad.addColorStop(0, 'rgba(30, 58, 138, 0.22)');
    bgGrad.addColorStop(1, 'rgba(5, 8, 14, 0)');
    ctx.fillStyle = bgGrad;
    ctx.fillRect(0, 0, w, h);

    // Subtle top chrome accent line
    ctx.strokeStyle = 'rgba(148, 163, 184, 0.22)';
    ctx.lineWidth = 3;
    ctx.beginPath();
    ctx.moveTo(40, 22);
    ctx.lineTo(w - 40, 22);
    ctx.stroke();

    // Left dial: Tachometer (RPM 0..8)
    this.drawDial(ctx, 215, 208, 142, {
      minVal: 0,
      maxVal: 8,
      value: Math.min(8, state.rpm / 1000),
      majorStep: 1,
      redStart: 6.5,
      unit: 'x1000 RPM',
      accentColor: '#38bdf8',
    });

    // Right dial: Speedometer (0..240 km/h)
    this.drawDial(ctx, w - 215, 208, 142, {
      minVal: 0,
      maxVal: 240,
      value: Math.min(240, state.speedKmh),
      majorStep: 20,
      redStart: 200,
      unit: 'km/h',
      accentColor: '#60a5fa',
    });

    // Center Multi-Information Display (MID)
    const cx = w * 0.5;
    ctx.fillStyle = 'rgba(15, 23, 42, 0.85)';
    ctx.strokeStyle = 'rgba(96, 165, 250, 0.28)';
    ctx.lineWidth = 2;
    this.roundRect(ctx, cx - 122, 82, 244, 248, 16);
    ctx.fill();
    ctx.stroke();

    // Digital speed readout
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillStyle = '#f8fafc';
    ctx.font = '800 66px sans-serif';
    ctx.fillText(Math.round(state.speedKmh).toString(), cx, 148);

    ctx.fillStyle = '#94a3b8';
    ctx.font = '700 18px sans-serif';
    ctx.fillText('KM/S', cx, 188);

    // Gear badge
    ctx.fillStyle = 'rgba(37, 99, 235, 0.25)';
    ctx.strokeStyle = '#3b82f6';
    ctx.lineWidth = 2;
    this.roundRect(ctx, cx - 38, 208, 76, 38, 8);
    ctx.fill();
    ctx.stroke();
    ctx.fillStyle = '#93c5fd';
    ctx.font = '800 26px sans-serif';
    ctx.fillText(state.gearLabel, cx, 228);

    // Odometer readout
    ctx.fillStyle = '#cbd5e1';
    ctx.font = '600 19px monospace';
    ctx.fillText(`ODO ${state.odometerKm.toFixed(1)} km`, cx, 272);

    // Fuel gauge bar inside bottom of MID
    const fuelPct = Math.max(0, Math.min(100, state.fuelPercent));
    const barX = cx - 84;
    const barY = 296;
    const barW = 168;
    const barH = 12;

    ctx.fillStyle = '#94a3b8';
    ctx.font = '700 14px sans-serif';
    ctx.textAlign = 'right';
    ctx.fillText('E', barX - 8, barY + 7);
    ctx.textAlign = 'left';
    ctx.fillText('F', barX + barW + 8, barY + 7);

    ctx.fillStyle = 'rgba(255,255,255,0.12)';
    this.roundRect(ctx, barX, barY, barW, barH, 6);
    ctx.fill();

    ctx.fillStyle = fuelPct < 18 ? '#ef4444' : '#10b981';
    this.roundRect(ctx, barX, barY, Math.max(4, (barW * fuelPct) / 100), barH, 6);
    ctx.fill();

    // Tell-tale Indicator Row along the top
    this.drawTellTales(ctx, cx, state);

    this.texture.needsUpdate = true;
  }

  drawDial(ctx, cx, cy, radius, opts) {
    const startAngle = Math.PI * 0.78;
    const endAngle = Math.PI * 2.22;
    const sweep = endAngle - startAngle;

    // Outer bezel ring
    ctx.beginPath();
    ctx.arc(cx, cy, radius + 8, 0, Math.PI * 2);
    ctx.strokeStyle = 'rgba(148, 163, 184, 0.35)';
    ctx.lineWidth = 4;
    ctx.stroke();

    // Inner dial background
    ctx.beginPath();
    ctx.arc(cx, cy, radius + 4, 0, Math.PI * 2);
    ctx.fillStyle = 'rgba(9, 13, 22, 0.92)';
    ctx.fill();

    // Active progress arc
    const valueFrac = Math.max(0, Math.min(1, (opts.value - opts.minVal) / (opts.maxVal - opts.minVal)));
    ctx.beginPath();
    ctx.arc(cx, cy, radius - 6, startAngle, startAngle + sweep * valueFrac);
    ctx.strokeStyle = opts.value >= opts.redStart ? '#ef4444' : opts.accentColor;
    ctx.lineWidth = 7;
    ctx.stroke();

    // Tick marks & numbers
    const totalRange = opts.maxVal - opts.minVal;
    const steps = totalRange / opts.majorStep;
    const minorPerMajor = 2;

    for (let i = 0; i <= steps * minorPerMajor; i++) {
      const frac = i / (steps * minorPerMajor);
      const val = opts.minVal + frac * totalRange;
      const angle = startAngle + frac * sweep;
      const isMajor = i % minorPerMajor === 0;
      const isRed = val >= opts.redStart;

      const rOuter = radius - 14;
      const rInner = isMajor ? radius - 30 : radius - 22;

      ctx.beginPath();
      ctx.moveTo(cx + Math.cos(angle) * rInner, cy + Math.sin(angle) * rInner);
      ctx.lineTo(cx + Math.cos(angle) * rOuter, cy + Math.sin(angle) * rOuter);
      ctx.strokeStyle = isRed ? '#ef4444' : isMajor ? '#f8fafc' : 'rgba(148, 163, 184, 0.55)';
      ctx.lineWidth = isMajor ? 3 : 1.5;
      ctx.stroke();

      if (isMajor) {
        const rText = radius - 48;
        ctx.fillStyle = isRed ? '#fca5a5' : '#e2e8f0';
        ctx.font = '700 18px sans-serif';
        ctx.textAlign = 'center';
        ctx.textBaseline = 'middle';
        ctx.fillText(String(Math.round(val)), cx + Math.cos(angle) * rText, cy + Math.sin(angle) * rText);
      }
    }

    // Unit caption
    ctx.fillStyle = '#94a3b8';
    ctx.font = '700 14px sans-serif';
    ctx.textAlign = 'center';
    ctx.fillText(opts.unit, cx, cy + 68);

    // Glowing needle
    const needleAngle = startAngle + valueFrac * sweep;
    ctx.save();
    ctx.translate(cx, cy);
    ctx.rotate(needleAngle);

    ctx.beginPath();
    ctx.moveTo(-18, -3);
    ctx.lineTo(radius - 20, -1.2);
    ctx.lineTo(radius - 20, 1.2);
    ctx.lineTo(-18, 3);
    ctx.closePath();
    ctx.fillStyle = '#ef4444';
    ctx.shadowColor = 'rgba(239, 68, 68, 0.7)';
    ctx.shadowBlur = 10;
    ctx.fill();
    ctx.restore();

    // Center cap
    ctx.beginPath();
    ctx.arc(cx, cy, 13, 0, Math.PI * 2);
    ctx.fillStyle = '#1e293b';
    ctx.fill();
    ctx.strokeStyle = '#94a3b8';
    ctx.lineWidth = 2;
    ctx.stroke();
  }

  drawTellTales(ctx, cx, state) {
    const y = 52;

    // Left Turn Signal Arrow
    this.drawArrowIcon(ctx, cx - 115, y, -1, state.leftSignalOn ? '#22c55e' : 'rgba(100,116,139,0.22)');

    // Right Turn Signal Arrow
    this.drawArrowIcon(ctx, cx + 115, y, 1, state.rightSignalOn ? '#22c55e' : 'rgba(100,116,139,0.22)');

    // Hazard Warning Triangle
    ctx.save();
    ctx.translate(cx, y);
    ctx.beginPath();
    ctx.moveTo(0, -12);
    ctx.lineTo(13, 10);
    ctx.lineTo(-13, 10);
    ctx.closePath();
    ctx.strokeStyle = state.hazardOn ? '#f59e0b' : 'rgba(100,116,139,0.22)';
    ctx.lineWidth = 3;
    ctx.stroke();
    ctx.restore();

    // Headlights (Low = green, High = blue)
    const beamColor =
      state.headlightMode === 2
        ? '#3b82f6'
        : state.headlightMode === 1
        ? '#22c55e'
        : 'rgba(100,116,139,0.22)';
    ctx.save();
    ctx.translate(cx - 60, y);
    ctx.fillStyle = beamColor;
    ctx.beginPath();
    ctx.arc(2, 0, 9, -Math.PI * 0.5, Math.PI * 0.5);
    ctx.fill();
    ctx.strokeStyle = beamColor;
    ctx.lineWidth = 2.5;
    for (let i = -1; i <= 1; i++) {
      ctx.beginPath();
      ctx.moveTo(-4, i * 5);
      ctx.lineTo(-14, i * 5 + (state.headlightMode === 1 ? 3 : 0));
      ctx.stroke();
    }
    ctx.restore();

    // Brake / Handbrake warning (!)
    const brakeWarn = state.handbrakeActive || state.heavyBrake;
    ctx.fillStyle = brakeWarn ? '#ef4444' : 'rgba(100,116,139,0.22)';
    ctx.font = '800 18px sans-serif';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText('(!)', cx + 56, y);

    // Check Engine Warning (lights up when damage >= 50%)
    const engineWarn = state.damage >= 50;
    ctx.fillStyle = engineWarn ? '#f59e0b' : 'rgba(100,116,139,0.2)';
    ctx.font = '800 13px sans-serif';
    ctx.fillText('ENG', cx - 165, y);

    // Seatbelt Indicator (briefly lit for first 3 seconds, then buckled)
    const beltWarn = state.seatbeltWarning;
    ctx.fillStyle = beltWarn ? '#ef4444' : 'rgba(100,116,139,0.2)';
    ctx.font = '800 13px sans-serif';
    ctx.fillText('BELT', cx + 168, y);
  }

  drawArrowIcon(ctx, x, y, dir, color) {
    ctx.save();
    ctx.translate(x, y);
    ctx.scale(dir, 1);
    ctx.fillStyle = color;
    ctx.beginPath();
    ctx.moveTo(-12, -5);
    ctx.lineTo(2, -5);
    ctx.lineTo(2, -11);
    ctx.lineTo(15, 0);
    ctx.lineTo(2, 11);
    ctx.lineTo(2, 5);
    ctx.lineTo(-12, 5);
    ctx.closePath();
    ctx.fill();
    ctx.restore();
  }

  roundRect(ctx, x, y, w, h, r) {
    ctx.beginPath();
    ctx.moveTo(x + r, y);
    ctx.arcTo(x + w, y, x + w, y + h, r);
    ctx.arcTo(x + w, y + h, x, y + h, r);
    ctx.arcTo(x, y + h, x, y, r);
    ctx.arcTo(x, y, x + w, y, r);
    ctx.closePath();
  }

  dispose() {
    this.texture.dispose();
  }
}
