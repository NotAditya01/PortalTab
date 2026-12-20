import { radius, advance } from "./physics.mjs";

const canvas = document.querySelector("canvas");
const ctx = canvas.getContext("2d");
const plate = document.createElement("canvas");
export const trail = [];
const tau = 2 * Math.PI;
const mint = "#85ffe0";

function ring(c, x, y, r, color, start = 0, end = tau) {
  c.beginPath();
  c.arc(x, y, r, start, end);
  c.strokeStyle = color;
  c.stroke();
}

export function resize() {
  const ratio = Math.min(devicePixelRatio, 2);
  const w = innerWidth,
    h = innerHeight;
  plate.width = canvas.width = w * ratio;
  plate.height = canvas.height = h * ratio;
  const c = plate.getContext("2d");
  c.scale(ratio, ratio);
  ctx.scale(ratio, ratio);
  c.translate(w / 2, h / 2);
  c.fillStyle = "#b2ffef33";
  for (let x = 0; x < w / 2; x += 24) {
    for (let y = 0; y < h / 2; y += 24) {
      for (const sx of [-1, 1]) for (const sy of [-1, 1]) c.fillRect(sx * x, sy * y, 1.3, 1.3);
    }
  }
  // Draw the contour lines once, outside the animation loop.
  for (const sign of [-1, 1]) {
    c.save();
    c.scale(sign, sign);
    c.strokeStyle = "#70daca1a";
    for (let i = 0; i < 28; i++) {
      c.beginPath();
      c.moveTo(-w * 0.55, h * (0.08 + i * 0.016));
      c.bezierCurveTo(
        -w * 0.18,
        h * (0.22 + i * 0.009),
        -w * (0.46 - i * 0.019),
        h * 0.46,
        w * 0.08,
        h * 0.57,
      );
      c.stroke();
    }
    c.restore();
  }
  const r = Math.min(w * 0.32, h * 0.17, Math.max(42, h * 0.22 - 38), 165);
  for (const scale of [1, 0.7, 0.4]) ring(c, 0, 0, r * scale, "#92ffdf33");
  for (let i = 0; i < 120; i++) {
    c.fillStyle = i % 10 ? "#8affa943" : "#a2ffeeaa";
    c.fillRect(-0.6, -r, 1.2, i % 10 ? 4 : 11);
    c.rotate(tau / 120);
  }
  c.fillStyle = "#9bcdcc";
  c.textAlign = "center";
  c.font = "11px monospace";
  for (let i = 0; i < 4; i++) {
    const angle = (i * tau) / 4;
    c.fillText(i * 90 + "°", Math.cos(angle) * (r + 23), Math.sin(angle) * (r + 19) + 4);
  }
}

function edge(gate, now) {
  const { axis, side, from, to } = gate;
  ctx.save();
  if (axis === "y") ctx.transform(0, 1, 1, 0, 0, 0);
  if (side > 0) {
    ctx.translate(axis === "x" ? innerWidth : innerHeight, 0);
    ctx.scale(-1, 1);
  }
  const glow = ctx.createLinearGradient(0, 0, 72, 0);
  glow.addColorStop(0, "#54ffce42");
  glow.addColorStop(1, "#54ffce00");
  ctx.fillStyle = glow;
  ctx.fillRect(0, from, 72, to - from);
  ctx.fillStyle = mint;
  ctx.fillRect(0, from, 4, to - from);
  ctx.fillStyle = "white";
  ctx.fillRect(1, from + ((now * 0.22) % Math.max(1, to - from - 36)), 3, 36);
  ctx.restore();
}

function dot(x, y, r, color) {
  ctx.beginPath();
  ctx.arc(x, y, r, 0, tau);
  ctx.fillStyle = color;
  ctx.fill();
}

export function render(ball, box, gates, drag, now) {
  ctx.clearRect(0, 0, innerWidth, innerHeight);
  ctx.drawImage(plate, 0, 0, innerWidth, innerHeight);
  for (const gate of gates) edge(gate, now);
  if (!ball) return;
  const { x, y, vx, vy } = ball;
  if (drag) {
    // Use the same wall and portal rules as a real shot.
    const probe = { x, y, vx: drag.vx, vy: drag.vy };
    const speed = Math.hypot(probe.vx, probe.vy);
    for (let i = 1; speed > 12 && i <= 24; i++) {
      if (advance(probe, 15 / speed, box, gates)) break;
      dot(probe.x, probe.y, 3 - i / 14, mint);
    }
  } else if (vx || vy) {
    trail.push({ x, y, now });
    while (trail[0].now < now - 220) trail.shift();
    for (const p of trail) {
      const t = 1 - (now - p.now) / 220;
      dot(p.x, p.y, radius * t, "rgba(255,117,71," + t * 0.32 + ")");
    }
  } else {
    const angle = now / 1700;
    ctx.lineWidth = 2;
    for (let i = 0; i < 3; i++) {
      const a = angle + (i * tau) / 3;
      ring(ctx, x, y, 33, mint, a, a + 1.2);
    }
    ctx.lineWidth = 1;
  }
  const light = ctx.createRadialGradient(x - 6, y - 8, 1, x, y, radius);
  light.addColorStop(0, "#fff5c8");
  light.addColorStop(0.38, "#ffb478");
  light.addColorStop(0.83, "#ff683b");
  light.addColorStop(1, "#ffad72");
  ctx.shadowColor = "#ff723b";
  ctx.shadowBlur = 22;
  dot(x, y, radius, light);
  ctx.shadowBlur = 0;
}
