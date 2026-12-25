// Lazy-loaded webcam hand tracking (MediaPipe HandLandmarker, bundled locally).

let landmarkerPromise = null;

export async function loadLandmarker() {
  if (!landmarkerPromise) {
    landmarkerPromise = (async () => {
      const { FilesetResolver, HandLandmarker } = await import('@mediapipe/tasks-vision');
      const wasm = new URL('./mediapipe/wasm', document.baseURI);
      const vision = await FilesetResolver.forVisionTasks(wasm.href);
      const options = (delegate) => ({
        baseOptions: { modelAssetPath: './models/hand_landmarker.task', delegate },
        runningMode: 'VIDEO',
        numHands: 1,
        minHandDetectionConfidence: 0.5,
        minHandPresenceConfidence: 0.5,
        minTrackingConfidence: 0.5,
      });
      try {
        return await HandLandmarker.createFromOptions(vision, options('GPU'));
      } catch {
        return await HandLandmarker.createFromOptions(vision, options('CPU'));
      }
    })();
  }
  try {
    return await landmarkerPromise;
  } catch (err) {
    landmarkerPromise = null;
    throw err;
  }
}

export async function openCamera() {
  const stream = await navigator.mediaDevices.getUserMedia({
    audio: false,
    video: { facingMode: 'user', width: { ideal: 1280 }, height: { ideal: 720 } },
  });
  const video = document.createElement('video');
  video.muted = true;
  video.playsInline = true;
  video.autoplay = true;
  video.srcObject = stream;
  await video.play();
  return { stream, video };
}
