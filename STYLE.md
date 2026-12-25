# Thermal Hand style notes

![Four states of Thermal Hand](examples/media/preview.png)

## Keep the hand in one piece

Start with the silhouette. Rounded fingertips overlap as the hand turns, and the thumb flows into a broad wrist. The valleys between fingers get shallower as the hand closes. Avoid outlining individual joints or drawing a seam where the fingers meet the palm.

The background is nearly black (`#050307`). A narrow rim follows the outer edge, while the wrist fades into the background. Let a single colour transition cross several fingers. A separate highlight around each finger makes the hand look assembled from tubes.

## Separate the loop from the gesture

The idle loop turns and curls the hand. Only a drag triggers the orb. The first five CSS pixels distinguish a tap from a drag. Once the pointer crosses that threshold, the pose freezes and a damped spring pulls the silhouette toward a circle. Its centre follows the pointer on a faster spring. The shader stretches the circle along its velocity, so it rounds out when the pointer stops.

On release, the hand briefly stretches vertically and narrows horizontally. Keep the overshoot in the proportions, not in the colour blend. A tap sends concentric colour bands through the silhouette without moving it.

## Motion data

`public/motion.bin` is a gzip stream with 536 samples. Each sample starts with a 240 × 240 single-channel distance field, then a 72 × 72 RGB colour field. Both use row-major unsigned bytes. Distance value 96 marks the contour; larger values are inside. The shader interpolates neighbouring samples at a nominal 30 samples per second. Two longer blends join the sampled passages into a loop.

Camera input replaces the sampled outline with a blurred mask. Draw the palm and fingers into the same mask before blurring so their roots merge. The camera palette comes from the shader and does not depend on the colours in the camera image.
