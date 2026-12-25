import { renderer } from './render.js';
import { loadLandmarker, openCamera } from './camera.js';

const canvas = document.querySelector('#stage');
const hint = document.querySelector('#hint');
const prompt = matchMedia('(pointer: coarse)').matches
  ? 'Tap to play using your camera'
  : 'Press P to play using your camera';
let size, scale;
function resize() {
  const density = Math.min(devicePixelRatio, 2, 1440 / innerHeight);
  canvas.width = Math.round(innerWidth * density);
  canvas.height = Math.round(innerHeight * density);
  size = Math.min(innerHeight, innerWidth * 1.35);
  scale = [innerWidth / size, innerHeight / size];
}
resize();
window.addEventListener('resize', resize);

let camera, tracker, mask, lastSeen, lastFrame;
const raw = document.createElement('canvas');
const soft = document.createElement('canvas');
raw.width = raw.height = soft.width = soft.height = 384;
const ctx = raw.getContext('2d');
const blur = soft.getContext('2d');

function updateHand(now) {
  const video = camera.video;
  if (video.currentTime === lastFrame || video.readyState < 2) return;
  lastFrame = video.currentTime;
  const hand = tracker.detectForVideo(video, now).landmarks[0];
  if (!hand) {
    if (now - lastSeen > 300) mask = null;
    return;
  }
  lastSeen = now;
  const aspect = video.videoWidth / video.videoHeight;
  const wrist = hand[0];
  const length = Math.hypot(
    (wrist.x - hand[9].x) * aspect,
    wrist.y - hand[9].y,
    (wrist.z - hand[9].z) * aspect,
  );
  const s = 113 / Math.max(0.08, length);
  const pts = hand.map((p) => [
    192 + (0.5 - wrist.x) * 160 + (wrist.x - p.x) * aspect * s,
    270 + (wrist.y - 0.7) * 85 + (p.y - wrist.y) * s,
  ]);
  const [x, y] = pts[0];
  ctx.clearRect(0, 0, 384, 384);
  ctx.fillStyle = ctx.strokeStyle = 'white';
  ctx.lineCap = ctx.lineJoin = 'round';
  ctx.beginPath();
  ctx.moveTo(x - 29, y);
  for (const i of [5, 9, 13, 17].sort((a, b) => pts[a][0] - pts[b][0]))
    ctx.lineTo(...pts[i]);
  ctx.lineTo(x + 29, y);
  ctx.closePath();
  ctx.fill();
  ctx.lineWidth = 32;
  ctx.stroke();
  ctx.beginPath();
  ctx.moveTo(x, y - 9);
  ctx.lineTo(x, 400);
  ctx.lineWidth = 87;
  ctx.stroke();
  for (let i = 1; i < 21; i += 4) {
    ctx.beginPath();
    ctx.moveTo(...pts[i]);
    ctx.bezierCurveTo(...pts[i + 1], ...pts[i + 2], ...pts[i + 3]);
    ctx.lineWidth = i === 1 ? 39 : i === 17 ? 28 : 32;
    ctx.stroke();
  }
  blur.filter = 'none';
  blur.fillStyle = 'black';
  blur.fillRect(0, 0, 384, 384);
  blur.filter = 'blur(5px)';
  blur.drawImage(raw, 0, 0);
  mask = soft;
}

function stopCamera() {
  camera?.stream.getTracks().forEach((track) => track.stop());
  camera = mask = lastFrame = null;
  hint.textContent = prompt;
}
hint.onclick = async () => {
  if (camera) return stopCamera();
  hint.disabled = true;
  hint.textContent = 'Starting camera…';
  try {
    const stream = await openCamera();
    try {
      tracker = await loadLandmarker();
    } catch (error) {
      stream.stream.getTracks().forEach((track) => track.stop());
      throw error;
    }
    camera = stream;
    hint.textContent = 'Show your hand · Stop camera';
  } catch {
    hint.textContent = 'Camera unavailable · Tap to retry';
  } finally {
    hint.disabled = false;
  }
};
window.addEventListener('pagehide', stopCamera);
let paused = false;
window.addEventListener('keydown', (e) => {
  if (e.repeat || e.altKey || e.metaKey || e.ctrlKey) return;
  if (e.key.toLowerCase() === 'p') hint.click();
  if (e.code === 'Space' && e.target !== hint) {
    e.preventDefault();
    paused = !paused;
  }
});

let clock = 0,
  frame = 15,
  previous,
  held,
  dragging = false,
  lastMove = -10;
const pointer = [0, 0],
  center = [0, 0],
  velocity = [0, 0];
const waves = new Float32Array(12).fill(-100);
let fold = 0,
  speed = 0;
function move(e) {
  if (!e.isPrimary) return;
  pointer[0] = (e.clientX - innerWidth / 2) / size;
  pointer[1] = (e.clientY - innerHeight / 2) / size;
  lastMove = clock;
  if (held && Math.hypot(e.clientX - held.x, e.clientY - held.y) > 5)
    dragging = true;
}
canvas.onpointerdown = (e) => {
  if (!e.isPrimary || e.button !== 0) return;
  canvas.setPointerCapture(e.pointerId);
  held = { x: e.clientX, y: e.clientY };
  move(e);
  waves.copyWithin(3, 0, 9);
  waves.set([...pointer, clock]);
};
canvas.onpointermove = move;
canvas.onlostpointercapture = canvas.onpointercancel = (e) => {
  if (!e.isPrimary) return;
  if (dragging && fold > 0.9 && !paused && !camera) frame = 1;
  held = null;
  dragging = false;
};

async function start() {
  const res = await fetch('./motion.bin');
  if (!res.ok) throw Error('Motion data unavailable');
  const bytes = await new Response(
    res.body.pipeThrough(new DecompressionStream('gzip')),
  ).arrayBuffer();
  const draw = renderer(canvas, new Uint8Array(bytes));
  hint.textContent = prompt;
  function tick(now) {
    const dt = Math.min(0.1, (now - (previous ?? now)) / 1000);
    previous = now;
    clock += dt;
    if (!paused && !dragging) frame = (frame + dt * 30) % 552;
    for (let remain = dt; remain > 0; remain -= 0.005) {
      const h = Math.min(0.005, remain);
      speed += ((Number(dragging) - fold) * 435 - speed * 21) * h;
      fold += speed * h;
      for (let j = 0; j < 2; j++) {
        velocity[j] += ((pointer[j] - center[j]) * 670 - velocity[j] * 36) * h;
        center[j] += velocity[j] * h;
      }
    }
    if (camera) {
      try {
        updateHand(now);
      } catch {
        stopCamera();
        hint.textContent = 'Hand tracking unavailable · Tap to retry';
      }
    }
    const f = frame < 232 ? frame : frame - 8;
    let a = Math.floor(f),
      b = a + 1,
      phase = f - a;
    if (frame >= 224 && frame < 233) {
      a = 224;
      b = 225;
      phase = (frame - 224) / 9;
    }
    if (frame >= 543) {
      a = 535;
      b = 0;
      phase = (frame - 543) / 9;
    }
    draw({
      frames: [a, b],
      phase,
      clock,
      fold,
      center,
      velocity,
      scale,
      pointer,
      waves,
      mask,
      warmth: dragging ? 0 : Math.exp(-4 * (clock - lastMove)),
    });
    requestAnimationFrame(tick);
  }
  requestAnimationFrame(tick);
}
start().catch((error) => {
  hint.textContent = error.message;
  console.error(error);
});
