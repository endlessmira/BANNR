/**
 * Slide transitions shared by the Carousel and the Carousel Set.
 * o = how far a slide is from the shown one (0 = shown, 1 = next, -1 = previous; fractions while dragging).
 * Each returns [transform, opacity, z-index]. TRANSITION_JS is the same function for the runtimes;
 * a unit test checks that both give the same result.
 */
export const TRANSITIONS: ReadonlyArray<readonly [string, string]> = [
  ['slide', 'Slide'], ['fade', 'Fade'], ['pop', 'Pop'], ['windmill', 'Windmill'], ['card', 'Card slider'], ['flip', 'Flip'],
];

const r3 = (v: number): number => Math.round(v * 1000) / 1000;

export function transitionAt(k: string, o: number): [string, number, number] {
  const a = Math.abs(o);
  const z = a < 0.5 ? 2 : 1;
  if (k === 'fade') return ['none', r3(Math.max(0, 1 - a)), z];
  if (k === 'pop') return [`scale(${r3(Math.max(0, 1 - a * 0.7))})`, r3(Math.max(0, 1 - a * 1.4)), z];
  if (k === 'windmill') return [`translateY(150%) rotate(${r3(o * 45)}deg) translateY(-150%)`, a < 1 ? 1 : 0, z];
  if (k === 'card') {
    return o > 0
      ? [`translateX(${r3(o * 100)}%)`, 1, 2]
      : [`translateX(${r3(o * 25)}%) scale(${r3(Math.max(0.6, 1 + o * 0.2))})`, r3(Math.max(0, 1 + o)), 1];
  }
  if (k === 'flip') return [`perspective(800px) rotateY(${r3(o * 180)}deg)`, a < 1 ? 1 : 0, z];
  return [`translateX(${r3(o * 100)}%)`, 1, 1];
}

/** transitionAt as plain JS, inserted into the carousel runtimes. */
export const TRANSITION_JS = String.raw`function (k, o) {
    var a = Math.abs(o), z = a < 0.5 ? 2 : 1;
    function r(v) { return Math.round(v * 1000) / 1000; }
    if (k === 'fade') return ['none', r(Math.max(0, 1 - a)), z];
    if (k === 'pop') return ['scale(' + r(Math.max(0, 1 - a * 0.7)) + ')', r(Math.max(0, 1 - a * 1.4)), z];
    if (k === 'windmill') return ['translateY(150%) rotate(' + r(o * 45) + 'deg) translateY(-150%)', a < 1 ? 1 : 0, z];
    if (k === 'card') return o > 0 ? ['translateX(' + r(o * 100) + '%)', 1, 2]
      : ['translateX(' + r(o * 25) + '%) scale(' + r(Math.max(0.6, 1 + o * 0.2)) + ')', r(Math.max(0, 1 + o)), 1];
    if (k === 'flip') return ['perspective(800px) rotateY(' + r(o * 180) + 'deg)', a < 1 ? 1 : 0, z];
    return ['translateX(' + r(o * 100) + '%)', 1, 1];
  }`;
