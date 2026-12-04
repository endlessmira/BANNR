import { describe, expect, it } from 'vitest';
import { carousel, placeUnit } from './carousel';
import { carouselset } from './carouselset';
import { resolveProps } from './settings';
import { TRANSITIONS, TRANSITION_JS, transitionAt } from './transitions';

const ctx = { id: 'x', sel: '#x', width: 300, height: 250 };

describe('carousel transitions', () => {
  it('the runtime and the editor place slides the same way', () => {
    const js = new Function('return ' + TRANSITION_JS)() as (k: string, o: number) => unknown;
    for (const [k] of TRANSITIONS) {
      for (const o of [-1.5, -1, -0.6, -0.25, 0, 0.3, 0.5, 0.8, 1, 2]) expect(js(k, o)).toEqual(transitionAt(k, o));
    }
  });

  it('the shown slide is fully visible; the others follow the transition', () => {
    for (const [k] of TRANSITIONS) expect(transitionAt(k, 0)[1]).toBe(1);
    expect(transitionAt('fade', 1)[1]).toBe(0);
    expect(transitionAt('flip', 0.3)[0]).toBe('perspective(800px) rotateY(54deg)');
    expect(transitionAt('card', 0.5)).toEqual(['translateX(50%)', 1, 2]);
    expect(transitionAt('slide', -1)).toEqual(['translateX(-100%)', 1, 1]);
  });

  it('Carousel: Transition for one-slide styles; Carousel Set: one transition per layer, on every slide', () => {
    expect(resolveProps(carousel, {}).transition).toBe('slide');
    expect(placeUnit('classic', 0.5, 150, 'fade').op).toBe(0.5);
    expect(placeUnit('double', 0.5, 150, 'fade').t).toBe('translateX(50%)');
    const p = resolveProps(carouselset, { layers: [{ kind: 'text', effect: 'flip' }] });
    const html = carouselset.render(p, {}, ctx).html;
    expect(html).toContain('data-fx="flip"');
    expect(html.split('class="bcs-c').length - 1).toBe(3);
    expect(carouselset.styles).toContain('@keyframes bcs-flip{');
    expect(carouselset.styles).toContain('@keyframes bcs-flip-out{');
    expect(carouselset.styles).toContain('.bcs-anim .bcs-l[data-fx="flip"]>.bcs-on{animation-name:bcs-flip}');
    expect(carouselset.styles).not.toContain('}.bcs-l[data-fx="flip"]>.bcs-on');
  });
});
