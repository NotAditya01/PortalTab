# PortalTab

Flick a ball out of one browser window and catch it in another. The mint strip shows where the ball can cross. If the windows only line up halfway, the rest of the edge acts like a wall.

![PortalTab ready for a launch](screenshots/launch.png)

## Try it

1. Run `python -m http.server 8753 --bind 127.0.0.1` in this folder and visit http://127.0.0.1:8753/. A static HTTPS host works too. There’s no build step.
2. Click **Open window** or open the same address in a second window in the same browser profile. Snap them side by side on one display at the same zoom. Keep both visible so the browser keeps drawing frames.
3. Drag in the window with the ball. The dots preview the shot, including bounces. Drag farther for more speed. Check the angle before releasing or press Esc to cancel. For a straight shot, use an arrow key.
4. Move one window down a little and aim through the glowing part. Close it to see the wall return. **Reset ball** brings the ball to the current window and clears the counter.

You can also stack windows vertically or line up three windows. If you see “Peer found”, the windows can hear each other but their edges aren’t close enough yet. Move them together until you see “Linked”.

![A diagonal shot in a single window](screenshots/motion.png)

## What crosses the channel? What if the second window sits lower?

`publish()` in `lab.js` sends a message on `portaltab-sync`. Here’s the shape of a horizontal transfer, with short IDs for readability.

```js
{
  type: "motion",
  box: { id: "A", x: 0, y: 100, size: { x: 600, y: 420 } },
  state: { owner: "B", author: "A", revision: 2, count: 1, speed: 460 },
  ball: { x: 19, y: 125, vx: 460, vy: 0 }
}
```

I use CSS pixels for distance and pixels per second for velocity. In `measure()` I estimate the side border from the difference between outer and inner width. I add the browser toolbar height and top border to `screenY` by taking outer height minus inner height minus the bottom border. Browser decorations vary, so this is an estimate.

In `advance()` in `physics.mjs`, the cross axis for a left-to-right shot is y. The line `ball[cross] += box[cross] - peer[cross]` converts the position before sending. If A starts at 100 and B at 175, a ball at y = 200 in A arrives at 200 + 100 − 175 = 125 in B. Both positions are 300 pixels from the top of the screen. The ball enters one radius plus any overshoot inside B. Both velocity components stay unchanged.

## What stops the same ball crossing twice?

On each animation frame, `tick()` passes elapsed seconds to `advance()`. It takes small steps and checks the edge against the shared opening. A solid wall reverses one velocity component. At an opening, the ball shifts into the destination window's coordinates, records that destination ID, and finishes any remaining movement for that frame inside the destination window before returning it.

`publish()` sets the sender’s local ball to `null` before posting. The next frame has nothing to move. In `receive()`, only the named owner keeps the ball. Each transfer increments the revision, so an old or repeated message can’t restart it. If two windows reset at once, the author ID breaks the tie. Before the first shot or reset, the earliest window keeps the ball.

With three windows, a heartbeat can announce a new owner before the shot arrives. If my window is that owner, I wait for the motion message with the actual coordinates and velocity before accepting its revision.

Each window sends its bounds every 250 ms and on resize. A closing window sends a leave message. If it disappears silently, `heartbeatTick()` drops it after 1,450 ms at the next check. If the missing window had the ball, the remaining window with the lowest ID respawns it.

## Checks

Run `node --test physics.test.mjs` for the geometry and motion tests. Node is only needed to run the tests. The app uses browser APIs throughout.

For the browser check I placed two separate Chrome windows side by side with an 8 px gap and a 75 px vertical offset, launched the ball with the left arrow key, and watched it bounce back and forth across 7 transfers at 460 px/s without duplicating. Closing the window holding the ball returned the remaining window to Solo and restored its solid wall. The screenshots show the single-window view.
