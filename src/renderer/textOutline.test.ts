import { describe, expect, it } from 'vitest';
import { createProject, createSize, createText } from '@/model/factories';
import type { TextElement } from '@/model/types';
import { renderBanner } from '@/renderer';

function render(stroke?: TextElement['textStyle']['textStroke']) {
  const el = createText({ id: 'eT' }) as TextElement;
  if (stroke) el.textStyle = { ...el.textStyle, textStroke: stroke };
  const size = createSize(300, 250, { elements: [el] });
  return renderBanner(createProject('S', { platform: 'cm360', sizes: [size] }), size.id, { resolveAsset: (id) => id });
}

describe('text outline', () => {
  it('a box stroke saved on a text layer is not drawn', () => {
    const el = createText({ id: 'eS' }) as TextElement;
    el.box = { stroke: { width: 2, color: '#ff0000', style: 'solid' } };
    const size = createSize(300, 250, { elements: [el] });
    const out = renderBanner(createProject('S', { platform: 'cm360', sizes: [size] }), size.id, { resolveAsset: (id) => id });
    expect(out.css).not.toContain('2px solid');
  });

  it('no outline: the text renders as before', () => {
    expect(render().html).not.toContain('bnr-ts');
  });
  it('an outline is drawn on a copy behind the letters', () => {
    const out = render({ width: 3, color: '#ff0000', join: 'round' });
    expect(out.html).toContain('class="bnr-ts" aria-hidden="true" style="-webkit-text-stroke:6px #ff0000;paint-order:stroke fill;stroke-linejoin:round"');
    expect(out.html.indexOf('bnr-ts')).toBeLessThan(out.html.lastIndexOf('<span>'));
    expect(out.css).toContain('>.bnr-ts{position:absolute');
  });
});
