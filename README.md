# Thermal Hand

[![License: MITNC-1.0](https://img.shields.io/badge/License-MITNC--1.0-red.svg)](LICENSE)

A WebGL study of thermal gradients on black. Drag the hand and it folds into a floating orb. Move quickly to stretch the orb, then release to watch the fingers spring open.

**[Try Thermal Hand](https://4fuu.github.io/style-ref-thermal-hand/)**

<p align="center">
  <a href="examples/media/demo.mp4"><img src="examples/media/demo.gif" width="640" alt="A hand changes colour, contracts into an orb under the pointer and opens again on release"></a>
</p>

<p align="center">
  <a href="examples/media/demo.mp4"><strong>Full demo (MP4)</strong></a> · 21.6 seconds · 1600 × 1000 · 15 fps · <a href="examples/media/preview.png">Key frames</a>
</p>

## Interaction

- Move the pointer over the hand to warm it. Click or tap to send a ripple through the colour field.
- Drag with a mouse or finger to gather the hand into an orb. Release to unfold it.
- Press `Space` to pause or resume the pose loop. Pointer effects stay active.
- Press `P` or tap the camera prompt to start or stop hand tracking. Use HTTPS or localhost and allow camera access. The demo loop takes over when no hand is visible.

## Run locally

Use Node.js 22.12 or newer and a browser with WebGL 2 and `DecompressionStream`.

```sh
npm ci
npm run dev
```

Open the local URL printed by Vite. The hand moves without camera permission. Run `npm run build` to create a static site in `dist/` and `npm run preview` to test it.

## How it works

The default loop interpolates hand outlines and colour samples derived from [Melike Turgut’s thermal gradient study](https://x.com/me____likex/status/2136147684499325400). The browser loads [motion.bin](public/motion.bin), not a video. [The interaction code](src/main.js) controls the spring and pointer input, and [the shader](src/render.js) blends the hand into a moving circle. See [STYLE.md](STYLE.md) for the visual rules and data layout.

Camera mode generates a separate silhouette from 21 landmarks. MediaPipe processes camera frames on the device and may send usage and performance metrics to Google. See the [MediaPipe privacy notice](public/mediapipe/NOTICE).

## License

The original code and documentation use the [MIT + NO CLAUDE License (MITNC-1.0)](LICENSE), `LicenseRef-MITNC-1.0`. Section 2 adds an exclusion to the standard MIT terms. This license does not cover third-party material, including the reference artwork and its derived visual data. [MediaPipe](public/mediapipe/LICENSE) and the [Hand Landmarker model](https://ai.google.dev/edge/mediapipe/solutions/vision/hand_landmarker) retain their own terms.
