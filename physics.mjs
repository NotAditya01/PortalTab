export const radius = 18;
export const clamp = (v, low, high) => Math.max(low, Math.min(v, high));

export function portals(box, peers) {
  const gates = [];
  for (const peer of peers) {
    for (const axis of ["x", "y"]) {
      const cross = axis === "x" ? "y" : "x";
      const side = peer[axis] > box[axis] ? 1 : -1;
      const gap =
        side > 0
          ? peer[axis] - box[axis] - box.size[axis]
          : box[axis] - peer[axis] - peer.size[axis];
      // Stacked windows have a toolbar between their drawing surfaces.
      if (gap < -32 || gap > (axis === "x" ? 96 : 200)) continue;
      const offset = peer[cross] - box[cross];
      const from = Math.max(0, offset);
      const to = Math.min(box.size[cross], offset + peer.size[cross]);
      if (to - from > 2 * radius) {
        gates.push({ axis, cross, side, from, to, peer, gap });
      }
    }
  }
  return gates.sort((a, b) => Math.abs(a.gap) - Math.abs(b.gap));
}

export function advance(ball, seconds, box, gates) {
  // Small steps keep fast flicks from skipping a corner.
  const steps = Math.ceil((seconds * Math.hypot(ball.vx, ball.vy)) / 4);
  let target = null;
  let activeBox = box;
  for (let i = 0; i < steps; i++) {
    ball.x += (ball.vx * seconds) / steps;
    ball.y += (ball.vy * seconds) / steps;
    for (const axis of ["x", "y"]) {
      const velocity = "v" + axis;
      const side = Math.sign(ball[velocity]);
      if (!side) continue;
      const wall = side > 0 ? activeBox.size[axis] - radius : radius;
      const overshoot = side * (ball[axis] - wall);
      if (overshoot < 0) continue;
      const gate = target
        ? null
        : gates.find(
            (g) =>
              g.axis === axis &&
              g.side === side &&
              ball[g.cross] >= g.from + radius &&
              ball[g.cross] <= g.to - radius,
          );
      if (gate) {
        const { peer, cross } = gate;
        ball[cross] += activeBox[cross] - peer[cross];
        ball[axis] = side > 0 ? radius + overshoot : peer.size[axis] - radius - overshoot;
        activeBox = peer;
        target = peer.id;
        continue;
      }
      ball[axis] = wall - side * overshoot;
      ball[velocity] *= -1;
    }
  }
  return target;
}
