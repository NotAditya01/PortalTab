import test from "node:test";
import assert from "node:assert/strict";
import { advance, portals, radius } from "./physics.mjs";

const box = (id, x, y) => ({ id, x, y, size: { x: 600, y: 420 } });
const a = box("a", 0, 100);
const b = box("b", 610, 175);
const down = box("d", 0, 620);
const ball = () => ({ x: 580, y: 200, vx: 300, vy: 40 });

test("offset windows keep the same desktop height and velocity", () => {
  const p = ball();
  assert.equal(advance(p, 0.01, a, portals(a, [b])), "b");
  assert.equal(p.y + b.y, 300.4);
  assert.equal(p.vx, 300);
  assert.equal(p.vy, 40);
  assert.equal(p.x, radius + 1);
  p.vx = -300;
  assert.equal(advance(p, 0.01, b, portals(b, [a])), "a");
  assert.ok(Math.abs(p.y - 200.8) < 1e-8);
});

test("the part above the overlap stays solid", () => {
  const p = { ...ball(), y: 60 };
  assert.equal(advance(p, 0.01, a, portals(a, [b])), null);
  assert.equal(p.vx, -300);
});

test("stacked windows keep horizontal position", () => {
  const p = { x: 254, y: 401, vx: 0, vy: 300 };
  assert.equal(advance(p, 0.01, a, portals(a, [down])), "d");
  assert.equal(p.x, 254);
  assert.equal(p.y, 20);
});

test("with three windows the ball goes to the correct neighbor", () => {
  const c = box("c", 1220, 100);
  const gates = portals(b, [a, c]);
  assert.equal(advance(ball(), 0.01, b, gates), "c");
  assert.equal(advance({ ...ball(), x: 19, vx: -300 }, 0.01, b, gates), "a");
});

test("separating or removing the peer restores the wall", () => {
  for (const peers of [[], [box("b", 900, 100)], [box("b", 0, 100)]]) {
    const p = ball();
    assert.equal(advance(p, 0.01, a, portals(a, peers)), null);
    assert.equal(p.vx, -300);
  }
});

test("30 and 144 Hz agree after a second of bouncing", () => {
  function run(hz) {
    const p = ball();
    for (let i = 0; i < hz; i++) advance(p, 1 / hz, a, []);
    return p;
  }
  const slow = run(30),
    fast = run(144);
  for (const k in slow) assert.ok(Math.abs(slow[k] - fast[k]) < 1e-7);
});
