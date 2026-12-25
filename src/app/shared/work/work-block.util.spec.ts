import {
  isHttpUrl,
  isSafeMediaUrl,
  prepareWorkMarkdown,
} from './work-block.util';
import type {
  BookShowcaseData,
  GameShowcaseData,
  ScreenShowcaseData,
} from './work.model';

describe('prepareWorkMarkdown', () => {
  it('replaces a valid fi-book fence with a work slot and parses all fields', () => {
    const source = [
      '前文',
      '',
      '```fi-book',
      'title: 小王子',
      'author: 圣-埃克苏佩里',
      'cover: /uploads/book.jpg',
      'originalTitle: Le Petit Prince',
      'translator: 马振聘',
      'publisher: 人民文学出版社',
      'year: 2003',
      '```',
      '',
      '后文',
    ].join('\n');

    const result = prepareWorkMarkdown(source);

    expect(result.entries.length).toBe(1);
    const entry = result.entries[0];
    expect(entry.error).toBeNull();
    expect(entry.warnings).toEqual([]);
    expect(entry.data).toEqual({
      kind: 'book',
      title: '小王子',
      author: '圣-埃克苏佩里',
      cover: '/uploads/book.jpg',
      originalTitle: 'Le Petit Prince',
      translator: '马振聘',
      publisher: '人民文学出版社',
      year: '2003',
    } satisfies BookShowcaseData);
    expect(result.markdown).toContain(
      `<div class="${entry.slotClass} fi-work-slot"></div>`,
    );
    expect(result.markdown).not.toContain('fi-book');
    expect(result.markdown.startsWith('前文\n')).toBeTrue();
    expect(result.markdown.trimEnd().endsWith('后文')).toBeTrue();
  });

  it('normalizes keys case-insensitively and skips comments and blank lines', () => {
    const source = [
      '```fi-book',
      '# 这是一行注释',
      '',
      'Title: 示例书',
      'AUTHOR: 示例作者',
      'Cover: assets/img/cover.png',
      '```',
    ].join('\n');

    const result = prepareWorkMarkdown(source);
    const entry = result.entries[0];

    expect(entry.error).toBeNull();
    expect(entry.data).toEqual({
      kind: 'book',
      title: '示例书',
      author: '示例作者',
      cover: 'assets/img/cover.png',
    } satisfies BookShowcaseData);
  });

  it('preserves existing markdown outside work blocks and assigns unique slot classes', () => {
    const source = [
      '段落',
      '',
      '```fi-book',
      'title: 书一',
      'author: 作者',
      'cover: assets/a.png',
      '```',
      '',
      '中间',
      '',
      '```fi-game',
      'title: 游戏一',
      'cover: assets/g.png',
      '```',
    ].join('\n');

    const result = prepareWorkMarkdown(source);

    expect(result.entries.length).toBe(2);
    expect(result.entries[0].slotClass).not.toBe(result.entries[1].slotClass);
    expect(result.markdown).toContain('段落');
    expect(result.markdown).toContain('中间');
    expect(result.markdown).toContain(
      `<div class="${result.entries[0].slotClass} fi-work-slot"></div>`,
    );
    expect(result.markdown).toContain(
      `<div class="${result.entries[1].slotClass} fi-work-slot"></div>`,
    );
  });

  it('returns the original source unchanged when no work block exists', () => {
    const source = '普通段落\n\n```ts\nconst a = 1;\n```';
    const result = prepareWorkMarkdown(source);

    expect(result.entries).toEqual([]);
    expect(result.markdown).toBe(source);
  });

  it('does not misidentify a normal code block containing work fence examples', () => {
    const source = [
      '````markdown',
      '```fi-book',
      'title: 只是示例',
      'author: 不该被解析',
      'cover: assets/example.png',
      '```',
      '````',
      '',
      '```js',
      'const demo = "fi-game";',
      '```',
    ].join('\n');

    const result = prepareWorkMarkdown(source);

    expect(result.entries).toEqual([]);
    expect(result.markdown).toBe(source);
  });

  it('supports tilde fences and strips up to three leading spaces', () => {
    const source = [
      '~~~fi-work',
      '  type: anime',
      '  title: 示例动画',
      '  poster: assets/poster.png',
      '~~~',
    ].join('\n');

    const result = prepareWorkMarkdown(source);
    const entry = result.entries[0];

    expect(entry.error).toBeNull();
    expect(entry.data).toEqual({
      kind: 'anime',
      type: 'anime',
      title: '示例动画',
      poster: 'assets/poster.png',
    } satisfies ScreenShowcaseData);
  });

  it('parses movie and anime with the same fi-work fence', () => {
    const source = [
      '```fi-work',
      'type: movie',
      'title: 千与千寻',
      'year: 2001',
      'director: 宫崎骏',
      'studio: 吉卜力工作室',
      'region: 日本',
      'poster: assets/movie.jpg',
      '```',
      '',
      '```fi-work',
      'type: ANIME',
      'title: 葬送的芙莉莲',
      'director: 斋藤圭一郎',
      'studio: MADHOUSE',
      'poster: assets/anime.jpg',
      '```',
    ].join('\n');

    const result = prepareWorkMarkdown(source);

    expect(result.entries.length).toBe(2);
    expect(result.entries[0].data?.kind).toBe('movie');
    expect(result.entries[1].data?.kind).toBe('anime');
    expect(result.entries[1].data).toEqual({
      kind: 'anime',
      type: 'anime',
      title: '葬送的芙莉莲',
      director: '斋藤圭一郎',
      studio: 'MADHOUSE',
      poster: 'assets/anime.jpg',
    } satisfies ScreenShowcaseData);
  });

  it('parses game fields including platform, developer, publisher, year and genre', () => {
    const source = [
      '```fi-game',
      'title: 塞尔达传说：旷野之息',
      'originalTitle: The Legend of Zelda: Breath of the Wild',
      'platform: Nintendo Switch',
      'developer: 任天堂企划制作本部',
      'publisher: 任天堂',
      'year: 2017',
      'genre: 动作冒险',
      'cover: /uploads/game.png',
      '```',
    ].join('\n');

    const result = prepareWorkMarkdown(source);
    const entry = result.entries[0];

    expect(entry.error).toBeNull();
    expect(entry.data).toEqual({
      kind: 'game',
      title: '塞尔达传说：旷野之息',
      originalTitle: 'The Legend of Zelda: Breath of the Wild',
      platform: 'Nintendo Switch',
      developer: '任天堂企划制作本部',
      publisher: '任天堂',
      year: '2017',
      genre: '动作冒险',
      cover: '/uploads/game.png',
    } satisfies GameShowcaseData);
  });

  it('treats legacy link fields as unknown keys without breaking the card', () => {
    const source = [
      '```fi-book',
      'title: 示例书',
      'author: 作者',
      'cover: assets/a.png',
      'link: https://example.com/book',
      'linkText: 豆瓣读书',
      '```',
    ].join('\n');

    const result = prepareWorkMarkdown(source);
    const entry = result.entries[0];
    const data = entry.data as BookShowcaseData;

    expect(entry.error).toBeNull();
    expect(data.title).toBe('示例书');
    expect('link' in data).toBeFalse();
    expect(entry.warnings.some((warning) => warning.includes('link'))).toBeTrue();
  });

  it('warns about unknown keys and lets the last duplicate key win', () => {
    const source = [
      '```fi-book',
      'title: 示例书',
      'author: 第一位作者',
      'author: 第二位作者',
      'unknownField: 被忽略',
      'cover: assets/a.png',
      '```',
    ].join('\n');

    const result = prepareWorkMarkdown(source);
    const entry = result.entries[0];
    const data = entry.data as BookShowcaseData;

    expect(entry.error).toBeNull();
    expect(data.author).toBe('第二位作者');
    expect(entry.warnings.some((warning) => warning.includes('unknownField'))).toBeTrue();
    expect(entry.warnings.some((warning) => warning.includes('重复'))).toBeTrue();
  });

  it('reports malformed lines as an in-place error', () => {
    const source = [
      '```fi-book',
      'title: 示例书',
      '这一行没有冒号',
      'author: 作者',
      'cover: assets/a.png',
      '```',
    ].join('\n');

    const result = prepareWorkMarkdown(source);
    const entry = result.entries[0];

    expect(entry.data).toBeNull();
    expect(entry.error).toContain('第 2 行');
    expect(entry.error).toContain('字段名: 值');
  });

  it('reports missing required fields for each block kind', () => {
    const book = prepareWorkMarkdown('```fi-book\npublisher: 出版社\n```').entries[0];
    expect(book.data).toBeNull();
    expect(book.error).toContain('title');
    expect(book.error).toContain('author');
    expect(book.error).toContain('cover');

    const work = prepareWorkMarkdown('```fi-work\ntitle: 缺类型\nposter: assets/a.png\n```').entries[0];
    expect(work.data).toBeNull();
    expect(work.error).toContain('type');

    const badType = prepareWorkMarkdown('```fi-work\ntype: drama\ntitle: 类型错\nposter: assets/a.png\n```').entries[0];
    expect(badType.data).toBeNull();
    expect(badType.error).toContain('movie');
    expect(badType.error).toContain('anime');

    const game = prepareWorkMarkdown('```fi-game\nplatform: PC\n```').entries[0];
    expect(game.data).toBeNull();
    expect(game.error).toContain('title');
    expect(game.error).toContain('cover');
  });

  it('rejects unsafe media URLs for all block kinds', () => {
    for (const badCover of [
      'javascript:alert(1)',
      'data:image/svg+xml,<svg onload=alert(1)>',
      '//evil.example/x.png',
      'file:///etc/passwd',
    ]) {
      const source = [
        '```fi-game',
        'title: 游戏',
        `cover: ${badCover}`,
        '```',
      ].join('\n');
      const entry = prepareWorkMarkdown(source).entries[0];

      expect(entry.data).toBeNull();
      expect(entry.error).toContain('cover');
    }

    const work = prepareWorkMarkdown('```fi-work\ntype: movie\ntitle: 电影\nposter: javascript:alert(1)\n```').entries[0];
    expect(work.data).toBeNull();
    expect(work.error).toContain('poster');
  });

  it('reports an empty work block', () => {
    const entry = prepareWorkMarkdown('```fi-book\n   \n```').entries[0];

    expect(entry.data).toBeNull();
    expect(entry.error).toContain('没有内容');
  });

  it('reports an unclosed work block in place without breaking the rest of the document', () => {
    const source = '```fi-book\ntitle: 未闭合\nauthor: 作者\ncover: assets/a.png';
    const result = prepareWorkMarkdown(source);
    const entry = result.entries[0];

    expect(entry.data).toBeNull();
    expect(entry.error).toContain('没有正确闭合');
    expect(result.markdown).toContain(`<div class="${entry.slotClass} fi-work-slot"></div>`);
    expect(result.markdown).not.toContain('未闭合');
  });
});

describe('URL safety helpers', () => {
  it('isHttpUrl only accepts absolute http and https URLs', () => {
    expect(isHttpUrl('https://example.com')).toBeTrue();
    expect(isHttpUrl('http://example.com/a?b=1')).toBeTrue();
    expect(isHttpUrl('HTTPS://example.com')).toBeTrue();
    expect(isHttpUrl('javascript:alert(1)')).toBeFalse();
    expect(isHttpUrl('data:text/html,x')).toBeFalse();
    expect(isHttpUrl('/relative')).toBeFalse();
    expect(isHttpUrl('example.com')).toBeFalse();
    expect(isHttpUrl('')).toBeFalse();
  });

  it('isSafeMediaUrl allows http(s) and site-relative paths only', () => {
    expect(isSafeMediaUrl('https://cdn.example.com/a.png')).toBeTrue();
    expect(isSafeMediaUrl('/uploads/a.png')).toBeTrue();
    expect(isSafeMediaUrl('assets/img/a.png')).toBeTrue();
    expect(isSafeMediaUrl('javascript:alert(1)')).toBeFalse();
    expect(isSafeMediaUrl('data:image/png;base64,abc')).toBeFalse();
    expect(isSafeMediaUrl('//cdn.example.com/a.png')).toBeFalse();
    expect(isSafeMediaUrl('#fragment')).toBeFalse();
    expect(isSafeMediaUrl('file:///a.png')).toBeFalse();
    expect(isSafeMediaUrl('')).toBeFalse();
  });
});
