/** Returns a hint while the player isn't framed well, or '' when ready. */
export function needUpperBody({ pose: b }, S) {
  if (!b || b.left.sh.v < .5 || b.right.sh.v < .5) return 'Looking for you. Step into view.';
  if (b.sw > S.w * .3) return 'Too close. Take a step back.';
  if (b.sw < S.w * .05) return 'Too far away. Come a bit closer.';
  if (b.nose.y < S.h * .08) return 'Your head is cut off. Step back or tilt the camera up.';
  if (b.cy > S.h * .78) return 'Tilt the camera down so your chest is visible.';
  if (b.cx < S.w * .25 || b.cx > S.w * .75) return 'Move to the middle.';
  return '';
}
export const needFace = ({ face }, S) => !face ? 'Looking for your face.' : face.size < S.h * .16 ? 'Come a bit closer.' : '';
