import { advance, portals, clamp, radius } from "./physics.mjs";
import { render, resize, trail } from "./view.js";

const $ = (id) => document.getElementById(id);
const canvas = document.querySelector("canvas");
const id = crypto.randomUUID();
$("id").textContent = id.slice(0, 5);
const peers = new Map();
let box,
  gates = [],
  channel,
  heartbeat,
  animation;
let drag,
  previous,
  lastOwnerSeen,
  notice = "";
let state;
let ball;

function center() {
  return { x: innerWidth / 2, y: innerHeight / 2, vx: 0, vy: 0 };
}

function measure() {
  const sideGap = Math.max(0, outerWidth - innerWidth);
  const heightGap = Math.max(0, outerHeight - innerHeight);
  const border = clamp(Math.round(sideGap / 2), 0, 16);
  box = {
    id,
    x: screenX + border,
    y: screenY + Math.max(0, Math.round(heightGap - border)),
    size: { x: innerWidth, y: innerHeight },
  };
  gates = portals(box, peers.values());
}

function showAim() {
  const speed = Math.round(Math.hypot(drag.vx, drag.vy));
  const degrees = Math.round((Math.atan2(drag.vy, drag.vx) * 180) / Math.PI);
  $("speed").textContent = speed;
  $("hint").textContent = speed > 12 ? "Release to launch" : "Drag to aim";
  $("guide").textContent = speed > 12 ? ((degrees + 360) % 360) + "°  ·  Esc to cancel" : "";
}

function hud() {
  const linked = gates.length > 0;
  $("status").classList.toggle("live", linked);
  const status = linked
    ? "Linked · " + (peers.size + 1) + " windows"
    : peers.size
      ? "Peer found"
      : "Solo";
  if ($("status").textContent !== status) $("status").textContent = status;
  $("count").textContent = String(state.count).padStart(2, "0");
  if (drag) return showAim();
  $("speed").textContent = state.speed;
  const away = state.owner !== id;
  canvas.style.cursor = away ? "default" : "crosshair";
  const owner = state.owner.slice(0, 5).toUpperCase();
  let hint = state.speed ? "" : "Drag to launch";
  let guide = "";
  if (away) hint = peers.has(state.owner) ? "Ball in " + owner : "Reconnecting...";
  if (linked && !state.speed && !away) guide = "Aim for the glow or use an arrow key.";
  if (!linked && peers.size) guide = "Place the windows side by side to link their edges.";
  if (!peers.size && !away && !state.speed)
    guide = "Open a second window and place it beside this one.";
  $("hint").textContent = hint;
  $("guide").textContent = notice || guide;
}

function announce(type = "pulse") {
  channel.postMessage({ type, box, state });
}

function heartbeatTick() {
  const now = performance.now();
  for (const [key, peer] of peers) {
    if (now - peer.seen > 1450) peers.delete(key);
  }
  measure();
  if (state.owner === id) lastOwnerSeen = now;
  else if (peers.has(state.owner)) lastOwnerSeen = peers.get(state.owner).seen;
  else if (now - lastOwnerSeen > 1450 && [id, ...peers.keys()].sort()[0] === id) reset();
  announce();
  hud();
}

// Only the recipient keeps the moving ball. Everyone gets the same score.
function publish(owner, next, count) {
  state = {
    owner,
    author: id,
    revision: state.revision + 1,
    count,
    speed: Math.round(Math.hypot(next.vx, next.vy)),
  };
  previous = performance.now();
  ball = owner === id ? next : null;
  lastOwnerSeen = performance.now();
  trail.length = 0;
  channel.postMessage({ type: "motion", box, state, ball: next });
  hud();
}

function reset() {
  drag = null;
  notice = "";
  publish(id, center(), 0);
}

// Keep the first window in charge until someone launches or resets.
function takesPriority(next, current) {
  if (next.revision !== current.revision) return next.revision > current.revision;
  if (!next.revision && next.opened !== current.opened) return next.opened < current.opened;
  return next.author > current.author;
}

function receive({ data }) {
  const { type, box: peer, state: incoming } = data;
  if (type === "leave") {
    if (peer.id === state.owner) lastOwnerSeen = performance.now();
    peers.delete(peer.id);
  } else {
    peers.set(peer.id, { ...peer, seen: performance.now() });
    if (type === "hello") notice = "";
    // A third window can relay the new owner before the actual ball arrives.
    const waitingForBall = incoming.owner === id && !data.ball;
    if (!waitingForBall && takesPriority(incoming, state)) {
      previous = performance.now();
      state = incoming;
      drag = null;
      trail.length = 0;
      ball = state.owner === id ? data.ball : null;
      lastOwnerSeen = performance.now();
    }
    if (peer.id === state.owner) lastOwnerSeen = performance.now();
    if (type === "hello") announce();
  }
  measure();
  hud();
}

function fit() {
  measure();
  resize();
  trail.length = 0;
  if (ball && !state.speed) ball = center();
  if (ball) {
    ball.x = clamp(ball.x, radius, innerWidth - radius);
    ball.y = clamp(ball.y, radius, innerHeight - radius);
  }
  announce();
}

function tick(now) {
  const dt = clamp((now - previous) / 1000, 0, 0.25);
  previous = now;
  if (ball && !drag && state.speed) {
    const target = advance(ball, dt, box, gates);
    if (target) publish(target, ball, state.count + 1);
  }
  render(ball, box, gates, drag, now);
  animation = requestAnimationFrame(tick);
}

canvas.onpointerdown = (e) => {
  if (e.button || drag || !ball) return;
  canvas.setPointerCapture(e.pointerId);
  drag = { pointer: e.pointerId, x: e.clientX, y: e.clientY, vx: 0, vy: 0 };
  hud();
};

function aim(e) {
  const dx = e.clientX - drag.x;
  const dy = e.clientY - drag.y;
  const scale = Math.min(5, 1400 / Math.hypot(dx, dy));
  drag.vx = dx * scale;
  drag.vy = dy * scale;
  showAim();
}
canvas.onpointermove = (e) => {
  if (drag?.pointer === e.pointerId) aim(e);
};
canvas.onpointerup = (e) => {
  if (drag?.pointer !== e.pointerId) return;
  aim(e);
  const { vx, vy } = drag;
  drag = null;
  if (Math.hypot(vx, vy) > 12) publish(id, { ...ball, vx, vy }, state.count);
  else hud();
};
canvas.onlostpointercapture = () => {
  drag = null;
  hud();
};
window.onkeydown = (e) => {
  if (e.key === "Escape") {
    drag = null;
    hud();
    return;
  }
  if (!ball || drag || e.repeat || e.metaKey || e.ctrlKey || e.altKey) return;
  const vector = { ArrowUp: [0, -1], ArrowDown: [0, 1], ArrowLeft: [-1, 0], ArrowRight: [1, 0] }[
    e.key
  ];
  if (vector) {
    e.preventDefault();
    publish(id, { ...ball, vx: vector[0] * 460, vy: vector[1] * 460 }, state.count);
  }
};
$("reset").onclick = reset;
$("open").onclick = () => {
  const width = Math.round(screen.availWidth / 2);
  const left = screenX < width ? width : 0;
  if (
    !window.open(
      location.href,
      "_blank",
      "popup,width=" + width + ",height=" + innerHeight + ",left=" + left + ",top=" + screenY,
    )
  ) {
    notice = "Allow pop-ups or open this URL in another window.";
    hud();
  }
};

function start() {
  channel = new BroadcastChannel("portaltab-sync");
  channel.onmessage = receive;
  drag = null;
  ball = center();
  state = { revision: 0, owner: id, author: id, count: 0, speed: 0, opened: Date.now() };
  lastOwnerSeen = previous = performance.now();
  fit();
  announce("hello");
  hud();
  heartbeat = setInterval(heartbeatTick, 250);
  window.addEventListener("resize", fit);
  animation = requestAnimationFrame(tick);
}
function closeLab() {
  if (!channel) return;
  announce("leave");
  channel.close();
  channel = null;
  peers.clear();
  clearInterval(heartbeat);
  cancelAnimationFrame(animation);
  window.removeEventListener("resize", fit);
}
window.addEventListener("beforeunload", closeLab);
window.addEventListener("pagehide", closeLab);
window.addEventListener("pageshow", (e) => {
  if (e.persisted) start();
});
start();
