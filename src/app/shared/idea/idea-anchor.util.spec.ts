import { buildAxis, nearestBlock } from './idea-anchor.util';

describe('idea anchor with work showcase blocks', () => {
  it('skips text inside work showcase slots when building the text axis', () => {
    const root = document.createElement('div');
    root.innerHTML = [
      '<p>第一段正文</p>',
      '<div class="fi-work-slot fi-work-slot--demo">',
      '  <flower-game-showcase>',
      '    <flower-work-showcase>',
      '      <div class="fi-work-showcase">',
      '        <dl><div class="fi-work-meta-row"><dt>开发商</dt><dd>任天堂</dd></div></dl>',
      '      </div>',
      '    </flower-work-showcase>',
      '  </flower-game-showcase>',
      '</div>',
      '<p>第二段正文</p>',
    ].join('');

    const axis = buildAxis(root);

    expect(axis.text).toBe('第一段正文\n第二段正文');
    const metaText = root.querySelector('dd')?.firstChild;
    expect(metaText).not.toBeNull();
    expect(nearestBlock(metaText ?? null, root)).toBeNull();
  });

  it('keeps regular paragraphs annotatable', () => {
    const root = document.createElement('div');
    root.innerHTML = '<p>普通段落</p>';

    const axis = buildAxis(root);

    expect(axis.text).toBe('普通段落');
    const textNode = root.querySelector('p')?.firstChild ?? null;
    expect(nearestBlock(textNode, root)?.tagName).toBe('P');
  });
});
