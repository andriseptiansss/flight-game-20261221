// All drawing: sunrise sky, patchwork fields in perspective, the duster
// in chase view, lit gauges and a HUD with altitude, speed and heading.
import { VIEW, PLANE, FIELD_COLORS, clamp, lerp } from './config.js';

const { w: W, h: H, horizon: HOR } = VIEW;
// Project a world point: x is -1..1 across the valley, z is 1 far .. 0 here,
// alt is 0 ground .. 1 ceiling. Returns screen point plus a scale factor.
function project(x, z, alt, camX) {
  const t = 1 - z;                       // 0 at horizon, 1 at the camera
  const persp = 0.06 + t * t * 1.5;
  const sx = W / 2 + (x - camX * 0.55) * persp * 560;
  const groundY = HOR + Math.pow(t, 1.65) * (H - HOR + 90);
  const sy = groundY - alt * persp * 330;
  return { x: sx, y: sy, s: persp, groundY };
}

function sky(ctx, g) {
  const grad = ctx.createLinearGradient(0, 0, 0, HOR + 40);
  grad.addColorStop(0, '#2e4a7a'); grad.addColorStop(0.45, '#7fa8cf');
  grad.addColorStop(0.8, '#f2c184'); grad.addColorStop(1, '#ffd9a0');
  ctx.fillStyle = grad; ctx.fillRect(0, 0, W, HOR + 40);
  // Sun low over the fields, off to the right.
  const sunX = W * 0.78 - g.plane.x * 40, sunY = HOR - 66;
  const glow = ctx.createRadialGradient(sunX, sunY, 4, sunX, sunY, 150);
  glow.addColorStop(0, 'rgba(255,236,180,0.95)'); glow.addColorStop(1, 'rgba(255,200,120,0)');
  ctx.fillStyle = glow; ctx.beginPath(); ctx.arc(sunX, sunY, 150, 0, 7); ctx.fill();
  ctx.fillStyle = '#fff3c4'; ctx.beginPath(); ctx.arc(sunX, sunY, 30, 0, 7); ctx.fill();
  // Thin dawn clouds drifting with distance.
  ctx.fillStyle = 'rgba(255,235,220,0.75)';
  for (let i = 0; i < 7; i++) {
    const cx = ((i * 263 - g.distance * 6) % (W + 320) + W + 320) % (W + 320) - 160;
    const cy = 42 + (i % 3) * 46, cw = 90 + (i % 4) * 42;
    ctx.beginPath(); ctx.ellipse(cx, cy, cw, 13 + (i % 3) * 4, 0, 0, 7); ctx.fill();
    ctx.beginPath(); ctx.ellipse(cx + cw * 0.4, cy + 8, cw * 0.6, 10, 0, 0, 7); ctx.fill();
  }
  // Far hills.
  ctx.fillStyle = '#5d7d63';
  ctx.beginPath(); ctx.moveTo(0, HOR);
  for (let x = 0; x <= W; x += 64)
    ctx.lineTo(x, HOR - 26 - Math.sin(x * 0.008 + 2) * 20 - Math.sin(x * 0.021) * 9);
  ctx.lineTo(W, HOR); ctx.closePath(); ctx.fill();
}

function fields(ctx, g) {
  const camX = g.plane.x;
  // Base ground so the valley fills the whole frame, edge to edge.
  const base = ctx.createLinearGradient(0, HOR, 0, H);
  base.addColorStop(0, '#8aa860'); base.addColorStop(1, '#5d8a3e');
  ctx.fillStyle = base; ctx.fillRect(0, HOR, W, H - HOR);
  const rows = 14, scroll = (g.distance * 2.2) % 1;
  for (let r = rows - 1; r >= 0; r--) {
    const zFar = 1 - (r + scroll) / rows, zNear = 1 - (r + 1 + scroll) / rows;
    const band = Math.floor(g.distance * 2.2) + r;
    for (let c = -6; c < 6; c++) {
      const x0 = c * 0.62, x1 = x0 + 0.62;
      const a = project(x0, clamp(zFar, 0, 1), 0, camX), b = project(x1, clamp(zFar, 0, 1), 0, camX);
      const d = project(x1, clamp(zNear, -0.05, 1), 0, camX), e = project(x0, clamp(zNear, -0.05, 1), 0, camX);
      ctx.fillStyle = FIELD_COLORS[Math.abs(band * 3 + c * 7) % FIELD_COLORS.length];
      ctx.beginPath(); ctx.moveTo(a.x, a.groundY); ctx.lineTo(b.x, b.groundY);
      ctx.lineTo(d.x, d.groundY); ctx.lineTo(e.x, e.groundY); ctx.closePath(); ctx.fill();
      // Crop rows inside each field, only where they are big enough to see.
      if (r < 6) {
        ctx.strokeStyle = 'rgba(40,70,30,0.25)'; ctx.lineWidth = 2;
        for (let k = 1; k < 5; k++) {
          const fx = x0 + (x1 - x0) * k / 5;
          const p1 = project(fx, clamp(zFar, 0, 1), 0, camX), p2 = project(fx, clamp(zNear, -0.05, 1), 0, camX);
          ctx.beginPath(); ctx.moveTo(p1.x, p1.groundY); ctx.lineTo(p2.x, p2.groundY); ctx.stroke();
        }
      }
    }
  }
  // Dirt road down the middle-left, a handy line to follow home.
  ctx.fillStyle = '#b99a6b';
  const r1 = project(-1.28, 1, 0, camX), r2 = project(-1.16, 1, 0, camX);
  const r3 = project(-1.16, -0.05, 0, camX), r4 = project(-1.28, -0.05, 0, camX);
  ctx.beginPath(); ctx.moveTo(r1.x, r1.groundY); ctx.lineTo(r2.x, r2.groundY);
  ctx.lineTo(r3.x, r3.groundY); ctx.lineTo(r4.x, r4.groundY); ctx.closePath(); ctx.fill();
}

function strip(ctx, g, s) {
  const camX = g.plane.x;
  const zNear = s.z - 0.10, zFar = s.z + 0.10;
  const corners = [
    project(s.lane - s.width, clamp(zFar, 0, 1), 0, camX),
    project(s.lane + s.width, clamp(zFar, 0, 1), 0, camX),
    project(s.lane + s.width, clamp(zNear, -0.05, 1), 0, camX),
    project(s.lane - s.width, clamp(zNear, -0.05, 1), 0, camX),
  ];
  const pulse = 0.55 + Math.sin(g.time * 6) * 0.2;
  ctx.fillStyle = s.done ? 'rgba(120,230,140,0.55)' : `rgba(255,214,64,${pulse})`;
  ctx.beginPath(); corners.forEach((p, i) => i ? ctx.lineTo(p.x, p.groundY) : ctx.moveTo(p.x, p.groundY));
  ctx.closePath(); ctx.fill();
  ctx.strokeStyle = s.done ? '#2f7d3a' : '#fff3b0'; ctx.lineWidth = Math.max(1, corners[2].s * 3);
  ctx.stroke();
  // Little flag poles so the strip reads from far off.
  for (const side of [-1, 1]) {
    const base = project(s.lane + side * s.width, clamp(s.z, 0, 1), 0, camX);
    const top = project(s.lane + side * s.width, clamp(s.z, 0, 1), 0.16, camX);
    ctx.strokeStyle = '#5a4632'; ctx.lineWidth = Math.max(1, base.s * 3);
    ctx.beginPath(); ctx.moveTo(base.x, base.groundY); ctx.lineTo(top.x, top.y); ctx.stroke();
    ctx.fillStyle = '#ff5a3c';
    const fw = 16 * base.s + 4;
    ctx.beginPath(); ctx.moveTo(top.x, top.y); ctx.lineTo(top.x + fw, top.y + fw * 0.32);
    ctx.lineTo(top.x, top.y + fw * 0.64); ctx.closePath(); ctx.fill();
  }
}

function ring(ctx, g, r) {
  const p = project(r.x, clamp(r.z, 0, 1), r.alt, g.plane.x);
  const rad = 92 * p.s + 8;
  ctx.lineWidth = Math.max(2, 10 * p.s);
  ctx.strokeStyle = 'rgba(70,170,255,0.35)';
  ctx.beginPath(); ctx.ellipse(p.x, p.y, rad * 1.06, rad * 0.92, 0, 0, 7); ctx.stroke();
  ctx.strokeStyle = '#4db2ff';
  ctx.beginPath(); ctx.ellipse(p.x, p.y, rad, rad * 0.86, 0, 0, 7); ctx.stroke();
  ctx.fillStyle = '#dff2ff'; ctx.font = `bold ${Math.max(10, 26 * p.s)}px system-ui, sans-serif`;
  ctx.textAlign = 'center'; ctx.fillText('REFILL', p.x, p.y - rad * 0.95);
  ctx.font = `${Math.max(12, 34 * p.s)}px system-ui, sans-serif`;
  ctx.fillText('💧', p.x, p.y + rad * 0.18);
}

function hazard(ctx, g, h) {
  const base = project(h.x, clamp(h.z, 0, 1), 0, g.plane.x);
  const top = project(h.x, clamp(h.z, 0, 1), h.height, g.plane.x);
  const s = base.s, gy = base.groundY;
  if (h.kind === 'barn' || h.kind === 'silo') {
    const bw = (h.kind === 'barn' ? 120 : 46) * s + 6, bh = gy - top.y;
    ctx.fillStyle = h.kind === 'barn' ? '#a03d2d' : '#c8ccd2';
    ctx.fillRect(base.x - bw / 2, gy - bh, bw, bh);
    ctx.fillStyle = h.kind === 'barn' ? '#6e2a1f' : '#9aa0a8';
    ctx.beginPath(); ctx.moveTo(base.x - bw / 2 - 4, gy - bh);
    ctx.lineTo(base.x, gy - bh - bw * 0.34); ctx.lineTo(base.x + bw / 2 + 4, gy - bh);
    ctx.closePath(); ctx.fill();
    if (h.kind === 'barn') {
      ctx.strokeStyle = '#f3e2c7'; ctx.lineWidth = Math.max(1, 3 * s);
      ctx.strokeRect(base.x - bw * 0.2, gy - bh * 0.62, bw * 0.4, bh * 0.62);
    }
    return;
  }
  // Windmill and pylon: lattice legs, then blades or cross-arms.
  ctx.strokeStyle = '#4c4238'; ctx.lineWidth = Math.max(1.5, 5 * s);
  const spread = 34 * s + 3;
  ctx.beginPath();
  ctx.moveTo(base.x - spread, gy); ctx.lineTo(top.x, top.y);
  ctx.moveTo(base.x + spread, gy); ctx.lineTo(top.x, top.y);
  ctx.moveTo(base.x - spread * 0.55, lerp(gy, top.y, 0.5));
  ctx.lineTo(base.x + spread * 0.55, lerp(gy, top.y, 0.5));
  ctx.stroke();
  if (h.kind === 'windmill') {
    const br = 62 * s + 5;
    ctx.strokeStyle = '#e8e2d4'; ctx.lineWidth = Math.max(1.5, 6 * s);
    for (let i = 0; i < 4; i++) {
      const a = h.spin + i * Math.PI / 2;
      ctx.beginPath(); ctx.moveTo(top.x, top.y);
      ctx.lineTo(top.x + Math.cos(a) * br, top.y + Math.sin(a) * br * 0.92); ctx.stroke();
    }
    ctx.fillStyle = '#c8452c'; ctx.beginPath(); ctx.arc(top.x, top.y, Math.max(2, 8 * s), 0, 7); ctx.fill();
  } else {
    ctx.lineWidth = Math.max(1.5, 5 * s);
    ctx.beginPath(); ctx.moveTo(top.x - 52 * s, top.y + 8 * s); ctx.lineTo(top.x + 52 * s, top.y + 8 * s); ctx.stroke();
    ctx.strokeStyle = 'rgba(30,30,30,0.55)'; ctx.lineWidth = Math.max(1, 2 * s);
    for (const off of [-52, 52]) {
      ctx.beginPath(); ctx.moveTo(top.x + off * s, top.y + 8 * s);
      ctx.quadraticCurveTo(top.x + off * s * 1.4, top.y + 90 * s, top.x + off * s * 2.6, gy - 30 * s);
      ctx.stroke();
    }
  }
}

function birds(ctx, g, b) {
  ctx.strokeStyle = '#26303c'; ctx.lineCap = 'round';
  for (const m of b.flock) {
    const p = project(b.x + m.dx, clamp(b.z, 0, 1), b.alt + m.dy, g.plane.x);
    const flap = Math.sin(g.time * 11 + m.ph) * 9 * p.s;
    const wdt = 26 * p.s + 3;
    ctx.lineWidth = Math.max(1.5, 4 * p.s);
    ctx.beginPath();
    ctx.moveTo(p.x - wdt, p.y - flap); ctx.quadraticCurveTo(p.x - wdt * 0.3, p.y + 3, p.x, p.y);
    ctx.quadraticCurveTo(p.x + wdt * 0.3, p.y + 3, p.x + wdt, p.y - flap);
    ctx.stroke();
  }
}

function plane(ctx, g) {
  const p = g.plane;
  const cx = W / 2 + p.x * 300, cy = 470 - p.alt * 210 + Math.sin(g.time * 7) * 2;
  ctx.save(); ctx.translate(cx, cy); ctx.rotate(p.bank * 0.55); ctx.scale(0.84, 0.84);
  const bob = Math.sin(g.time * 23) * 1.2;
  // Spray boom mist behind the wings.
  if (p.spraying) {
    const mist = ctx.createLinearGradient(0, 18, 0, 120);
    mist.addColorStop(0, 'rgba(240,250,235,0.75)'); mist.addColorStop(1, 'rgba(240,250,235,0)');
    ctx.fillStyle = mist;
    ctx.beginPath(); ctx.moveTo(-150, 16); ctx.lineTo(150, 16);
    ctx.lineTo(215, 125); ctx.lineTo(-215, 125); ctx.closePath(); ctx.fill();
  }
  // Lower wing, fuselage, upper wing: a yellow biplane duster from behind.
  ctx.fillStyle = '#e8a91c';
  ctx.beginPath(); ctx.ellipse(0, 26 + bob, 168, 17, 0, 0, 7); ctx.fill();
  ctx.fillStyle = '#c98a12'; ctx.fillRect(-168, 24 + bob, 336, 5);
  const body = ctx.createLinearGradient(0, -46, 0, 44);
  body.addColorStop(0, '#ffd23e'); body.addColorStop(1, '#dd9410');
  ctx.fillStyle = body;
  ctx.beginPath(); ctx.ellipse(0, 0, 40, 52, 0, 0, 7); ctx.fill();
  // Hopper tank and cockpit with a pilot's helmet.
  ctx.fillStyle = '#f4f6f8'; ctx.beginPath(); ctx.ellipse(0, 20, 30, 20, 0, 0, 7); ctx.fill();
  ctx.fillStyle = '#2c4a63'; ctx.beginPath(); ctx.ellipse(0, -22, 24, 20, 0, 0, 7); ctx.fill();
  ctx.fillStyle = '#f2c894'; ctx.beginPath(); ctx.arc(0, -28, 11, 0, 7); ctx.fill();
  ctx.fillStyle = '#b03a2e'; ctx.beginPath(); ctx.arc(0, -31, 11.5, Math.PI, 0); ctx.fill();
  ctx.fillStyle = '#ffd23e';
  ctx.beginPath(); ctx.ellipse(0, -40, 178, 15, 0, 0, 7); ctx.fill();
  ctx.fillStyle = '#c98a12'; ctx.fillRect(-178, -42, 356, 5);
  // Wing struts and red tips.
  ctx.strokeStyle = '#7a5a18'; ctx.lineWidth = 4;
  for (const sx of [-118, -58, 58, 118]) {
    ctx.beginPath(); ctx.moveTo(sx, -36); ctx.lineTo(sx * 0.94, 22); ctx.stroke();
  }
  ctx.fillStyle = '#c8452c';
  ctx.fillRect(-182, -47, 26, 13); ctx.fillRect(156, -47, 26, 13);
  ctx.fillRect(-172, 19 + bob, 24, 12); ctx.fillRect(148, 19 + bob, 24, 12);
  // Tail and spinning prop blur up front (seen edge-on from behind).
  ctx.fillStyle = '#e8a91c';
  ctx.beginPath(); ctx.moveTo(-8, 38); ctx.lineTo(8, 38); ctx.lineTo(4, 66); ctx.lineTo(-4, 66); ctx.closePath(); ctx.fill();
  ctx.fillStyle = 'rgba(60,50,40,0.28)';
  ctx.beginPath(); ctx.ellipse(0, -4, 96, 10 + Math.abs(Math.sin(g.time * 31)) * 26, 0, 0, 7); ctx.fill();
  // Spray nozzles along the boom.
  ctx.fillStyle = '#54606a';
  for (let i = -6; i <= 6; i++) ctx.fillRect(i * 24 - 2, 40 + bob, 4, 9);
  ctx.restore();
  // Soft shadow on the crop, so height is easy to judge.
  const sh = project(p.x, 0.02, 0, p.x);
  ctx.fillStyle = 'rgba(20,40,20,0.30)';
  ctx.beginPath(); ctx.ellipse(cx, Math.min(H - 86, sh.groundY - 8), 150 - p.alt * 70, 15, 0, 0, 7); ctx.fill();
}

function gauge(ctx, x, y, r, frac, label, value, color) {
  ctx.fillStyle = 'rgba(16,24,34,0.82)';
  ctx.beginPath(); ctx.arc(x, y, r, 0, 7); ctx.fill();
  ctx.strokeStyle = '#d8c690'; ctx.lineWidth = 2; ctx.stroke();
  const a0 = Math.PI * 0.75, a1 = Math.PI * 2.25;
  ctx.strokeStyle = 'rgba(255,255,255,0.25)'; ctx.lineWidth = 5;
  ctx.beginPath(); ctx.arc(x, y, r - 9, a0, a1); ctx.stroke();
  ctx.strokeStyle = color;
  ctx.beginPath(); ctx.arc(x, y, r - 9, a0, a0 + (a1 - a0) * clamp(frac, 0, 1)); ctx.stroke();
  const na = a0 + (a1 - a0) * clamp(frac, 0, 1);
  ctx.strokeStyle = '#fff'; ctx.lineWidth = 2.5;
  ctx.beginPath(); ctx.moveTo(x, y); ctx.lineTo(x + Math.cos(na) * (r - 13), y + Math.sin(na) * (r - 13)); ctx.stroke();
  ctx.fillStyle = '#ffe9b0'; ctx.font = 'bold 11px system-ui, sans-serif'; ctx.textAlign = 'center';
  ctx.fillText(label, x, y + r * 0.52);
  ctx.fillStyle = '#fff'; ctx.font = 'bold 14px system-ui, sans-serif';
  ctx.fillText(value, x, y + r * 0.52 + 15);
}

function hud(ctx, g) {
  const p = g.plane, altFt = Math.round(p.alt * PLANE.maxAltFt);
  // Compass strip across the top.
  ctx.fillStyle = 'rgba(16,24,34,0.94)'; ctx.fillRect(W / 2 - 230, 14, 460, 38);
  ctx.strokeStyle = '#d8c690'; ctx.strokeRect(W / 2 - 230, 14, 460, 38);
  ctx.textAlign = 'center';
  for (let d = -50; d <= 50; d += 10) {
    const hdg = ((Math.round(p.heading / 10) * 10 + d) % 360 + 360) % 360;
    const x = W / 2 + d * 4.2 - (p.heading % 10) * 4.2;
    if (x < W / 2 - 218 || x > W / 2 + 218) continue;
    const label = hdg === 0 ? 'N' : hdg === 90 ? 'E' : hdg === 180 ? 'S' : hdg === 270 ? 'W' : String(hdg / 10);
    ctx.fillStyle = label.length === 1 && 'NESW'.includes(label) ? '#ffd76a' : '#cfe0ee';
    ctx.font = 'bold 15px system-ui, sans-serif';
    ctx.fillText(label, x, 39);
  }
  ctx.fillStyle = '#ff5a3c';
  ctx.beginPath(); ctx.moveTo(W / 2 - 7, 52); ctx.lineTo(W / 2 + 7, 52); ctx.lineTo(W / 2, 62); ctx.closePath(); ctx.fill();
  ctx.fillStyle = '#fff'; ctx.font = 'bold 17px system-ui, sans-serif';
  ctx.fillText(`HDG ${String(Math.round(p.heading)).padStart(3, '0')}°`, W / 2, 82);

  // Speed and altitude tapes.
  const tape = (x, title, value, unit, frac, color) => {
    ctx.fillStyle = 'rgba(16,24,34,0.72)'; ctx.fillRect(x, 120, 92, 300);
    ctx.strokeStyle = '#d8c690'; ctx.strokeRect(x, 120, 92, 300);
    ctx.fillStyle = '#ffe9b0'; ctx.font = 'bold 13px system-ui, sans-serif';
    ctx.fillText(title, x + 46, 142);
    ctx.fillStyle = 'rgba(255,255,255,0.18)'; ctx.fillRect(x + 34, 156, 24, 218);
    ctx.fillStyle = color;
    const fh = 218 * clamp(frac, 0, 1);
    ctx.fillRect(x + 34, 374 - fh, 24, fh);
    ctx.fillStyle = '#fff'; ctx.font = 'bold 21px system-ui, sans-serif';
    ctx.fillText(value, x + 46, 402);
    ctx.font = '12px system-ui, sans-serif'; ctx.fillStyle = '#cfe0ee';
    ctx.fillText(unit, x + 46, 418);
  };
  tape(18, 'SPEED', String(Math.round(p.knots)), 'knots', p.knots / PLANE.maxKnots,
       p.knots < PLANE.stallKnots ? '#ff6a55' : '#7fd08a');
  tape(W - 110, 'ALTITUDE', String(altFt), 'feet', p.alt,
       p.alt < PLANE.sprayCeiling ? '#7fd08a' : '#ffd76a');
  ctx.fillStyle = '#b6f09a'; ctx.font = 'bold 12px system-ui, sans-serif';
  ctx.fillText(p.alt < PLANE.sprayCeiling ? 'SPRAY HEIGHT ✓' : 'too high to spray', W - 64, 438);

  // Score block, top left under the tape.
  ctx.textAlign = 'left';
  ctx.fillStyle = 'rgba(16,24,34,0.72)'; ctx.fillRect(18, 438, 218, 96);
  ctx.strokeStyle = '#d8c690'; ctx.strokeRect(18, 438, 218, 96);
  ctx.fillStyle = '#fff'; ctx.font = 'bold 26px system-ui, sans-serif';
  ctx.fillText(`SCORE ${g.score}`, 32, 472);
  ctx.font = 'bold 16px system-ui, sans-serif'; ctx.fillStyle = '#ffd76a';
  ctx.fillText(`Field ${g.wave} · strips left ${Math.max(0, g.stripsLeft)}`, 32, 498);
  ctx.fillStyle = '#b6f09a';
  ctx.fillText(g.combo > 1 ? `combo x${g.combo}` : `covered ${g.covered}`, 32, 522);

  // Lit gauges along the bottom, like a real panel.
  ctx.fillStyle = 'rgba(24,20,16,0.88)'; ctx.fillRect(0, H - 108, W, 108);
  ctx.fillStyle = '#3a2f22'; ctx.fillRect(0, H - 108, W, 5);
  gauge(ctx, W / 2 - 330, H - 54, 46, p.throttle, 'THROTTLE', `${Math.round(p.throttle * 100)}%`, '#ffd76a');
  gauge(ctx, W / 2 - 110, H - 54, 46, g.tank / 100, 'SPRAY TANK', `${Math.round(g.tank)}`, g.tank < 20 ? '#ff6a55' : '#9ad7ff');
  gauge(ctx, W / 2 + 110, H - 54, 46, g.fuel / 100, 'FUEL', `${Math.round(g.fuel)}`, g.fuel < 20 ? '#ff6a55' : '#ffb35c');
  gauge(ctx, W / 2 + 330, H - 54, 46, g.hull / 100, 'HULL', `${Math.max(0, Math.round(g.hull))}`, g.hull < 30 ? '#ff6a55' : '#7fd08a');
  ctx.fillStyle = '#cfe0ee'; ctx.font = 'bold 14px system-ui, sans-serif'; ctx.textAlign = 'left';
  const windTxt = Math.abs(g.wind) < 0.06 ? 'wind calm' : `wind pushing ${g.wind > 0 ? 'right' : 'left'} ${Math.abs(Math.round(g.wind * 22))} kt`;
  ctx.fillText(windTxt, 24, H - 58);
  ctx.fillText('Space / hold mouse: spray', 24, H - 34);
  ctx.textAlign = 'right';
  ctx.fillText('Arrows steer · W/S throttle', W - 24, H - 58);
  ctx.fillText('P pause · M mute', W - 24, H - 34);
  ctx.textAlign = 'center';

  if (g.flash && g.mode === 'play') {
    ctx.fillStyle = 'rgba(140,30,20,0.85)';
    const tw = ctx.measureText(g.flash).width + 90;
    ctx.fillRect(W / 2 - tw / 2, 96, tw, 34);
    ctx.fillStyle = '#fff'; ctx.font = 'bold 19px system-ui, sans-serif';
    ctx.fillText(g.flash, W / 2, 119);
  }
  g.popups.forEach((q, i) => {
    ctx.globalAlpha = clamp(1.6 - q.t, 0, 1);
    ctx.fillStyle = q.color; ctx.font = 'bold 26px system-ui, sans-serif';
    ctx.fillText(q.text, W / 2, 190 + i * 34 - q.t * 26);
    ctx.globalAlpha = 1;
  });
  if (g.waveMsg > 0 && g.mode === 'play') {
    ctx.fillStyle = 'rgba(16,24,34,0.78)'; ctx.fillRect(W / 2 - 300, 250, 600, 84);
    ctx.strokeStyle = '#ffd76a'; ctx.strokeRect(W / 2 - 300, 250, 600, 84);
    ctx.fillStyle = '#ffd76a'; ctx.font = 'bold 34px system-ui, sans-serif';
    ctx.fillText(`FIELD ${g.wave}`, W / 2, 290);
    ctx.fillStyle = '#fff'; ctx.font = '18px system-ui, sans-serif';
    ctx.fillText(`Cover ${g.stripsLeft} glowing strips, low and spraying`, W / 2, 318);
  }
}

function panel(ctx, title, lines, foot) {
  ctx.fillStyle = 'rgba(12,18,28,0.62)'; ctx.fillRect(0, 0, W, H);
  ctx.fillStyle = 'rgba(20,28,40,0.94)'; ctx.fillRect(W / 2 - 390, 92, 780, 470);
  ctx.strokeStyle = '#ffd76a'; ctx.lineWidth = 3; ctx.strokeRect(W / 2 - 390, 92, 780, 470);
  ctx.textAlign = 'center';
  ctx.fillStyle = '#ffd76a'; ctx.font = 'bold 64px Georgia, serif';
  ctx.fillText(title, W / 2, 188);
  ctx.fillStyle = '#f2ead8'; ctx.font = '21px system-ui, sans-serif';
  lines.forEach((line, i) => ctx.fillText(line, W / 2, 240 + i * 33));
  ctx.fillStyle = '#9ad7ff'; ctx.font = 'bold 24px system-ui, sans-serif';
  ctx.fillText(foot, W / 2, 532);
}

export function draw(ctx, g) {
  ctx.save();
  if (g.shake > 0) ctx.translate((Math.random() - 0.5) * 14 * g.shake, (Math.random() - 0.5) * 10 * g.shake);
  sky(ctx, g);
  fields(ctx, g);
  const sorted = [
    ...g.strips.map((o) => ({ z: o.z, fn: () => strip(ctx, g, o) })),
    ...g.hazards.map((o) => ({ z: o.z, fn: () => hazard(ctx, g, o) })),
    ...g.rings.map((o) => ({ z: o.z, fn: () => ring(ctx, g, o) })),
    ...g.birds.map((o) => ({ z: o.z, fn: () => birds(ctx, g, o) })),
  ].sort((a, b) => b.z - a.z);
  sorted.forEach((o) => o.fn());
  // Lingering spray puffs.
  for (const q of g.puffs) {
    const p = project(q.x, clamp(q.z, 0, 1), q.alt, g.plane.x);
    ctx.fillStyle = `rgba(245,252,240,${0.5 * (1 - q.t)})`;
    ctx.beginPath(); ctx.ellipse(p.x, p.y, 46 * p.s + q.t * 30, 13 * p.s + q.t * 8, 0, 0, 7); ctx.fill();
  }
  plane(ctx, g);
  ctx.restore();
  hud(ctx, g);
  if (g.mode === 'menu') {
    panel(ctx, 'DAWN DUSTER', [
      'First light, full tank, and the whole valley wants spraying',
      'before the heat burns the mist off. That is your job.',
      '',
      'Fly LOW over each glowing crop strip and hold Space to spray.',
      'Blue rings refill the tank and top up fuel. Windmills,',
      'pylons, barns and bird flocks are all harder than you are.',
      '',
      'Arrows or drag to steer · W/S throttle · Space spray',
    ], 'Press Enter or click to start the engine');
  } else if (g.mode === 'end') {
    panel(ctx, 'BACK AT THE STRIP', [
      g.overReason, '',
      `Score ${g.score}   ·   strips covered ${g.covered}   ·   missed ${g.missed}`,
      `Best combo x${g.bestCombo}   ·   reached field ${g.wave}`,
      '',
      'The farmer still paid for the strips you did cover.',
      'He also left a thermos on the wing. Decent of him.',
    ], 'Press Enter to fly again');
  } else if (g.mode === 'pause') {
    panel(ctx, 'PAUSED', ['Engine idling over the beans.', 'The strips will wait. The wind might not.'],
          'Press P to keep flying');
  }
}
