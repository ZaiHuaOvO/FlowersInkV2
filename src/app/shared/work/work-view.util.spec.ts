import {
  buildBookView,
  buildGameView,
  buildScreenView,
} from './work-view.util';

describe('work view builders', () => {
  it('builds a book view with author as primary and publisher meta', () => {
    const view = buildBookView({
      kind: 'book',
      title: '  小王子  ',
      cover: ' assets/img/book.png ',
      author: ' 圣-埃克苏佩里 ',
      originalTitle: ' Le Petit Prince ',
      translator: '马振聘',
      publisher: '人民文学出版社',
      year: '2003',
    });

    expect(view.kind).toBe('book');
    expect(view.title).toBe('小王子');
    expect(view.subtitle).toBe('Le Petit Prince');
    expect(view.primary).toBe('圣-埃克苏佩里');
    expect(view.primaryLabel).toBeUndefined();
    expect(view.meta).toEqual([
      { label: '译者', value: '马振聘' },
      { label: '出版社', value: '人民文学出版社' },
      { label: '出版年份', value: '2003' },
    ]);
    expect(view.mediaUrl).toBe('assets/img/book.png');
    expect(view.mediaShape).toBe('portrait');
    expect(view.mediaLabel).toBe('封面');
  });

  it('filters empty optional fields', () => {
    const view = buildBookView({
      kind: 'book',
      title: '示例书',
      cover: 'assets/a.png',
      author: '作者',
      publisher: '   ',
    });

    expect(view.meta).toEqual([]);
    expect(view.subtitle).toBeUndefined();
  });

  it('drops unsafe media URLs', () => {
    const view = buildBookView({
      kind: 'book',
      title: '示例书',
      cover: 'javascript:alert(1)',
      author: '作者',
    });

    expect(view.mediaUrl).toBe('');
  });

  it('builds movie views with 电影 badge and director / studio labels', () => {
    const view = buildScreenView({
      kind: 'movie',
      type: 'movie',
      title: '千与千寻',
      poster: 'assets/movie.jpg',
      originalTitle: '千と千尋の神隠し',
      year: '2001',
      director: '宫崎骏',
      studio: '吉卜力工作室',
      region: '日本',
    });

    expect(view.kind).toBe('movie');
    expect(view.badge).toBe('电影');
    expect(view.meta).toEqual([
      { label: '年份', value: '2001' },
      { label: '导演', value: '宫崎骏' },
      { label: '制作公司', value: '吉卜力工作室' },
      { label: '地区', value: '日本' },
    ]);
    expect(view.mediaShape).toBe('portrait');
    expect(view.mediaLabel).toBe('海报');
    expect(view.primary).toBeUndefined();
  });

  it('builds anime views with 动漫 badge and 监督 / 动画制作 labels', () => {
    const view = buildScreenView({
      kind: 'anime',
      type: 'anime',
      title: '葬送的芙莉莲',
      poster: 'assets/anime.jpg',
      year: '2023',
      director: '斋藤圭一郎',
      studio: 'MADHOUSE',
      region: '日本',
    });

    expect(view.kind).toBe('anime');
    expect(view.badge).toBe('动漫');
    expect(view.meta).toEqual([
      { label: '年份', value: '2023' },
      { label: '监督', value: '斋藤圭一郎' },
      { label: '动画制作', value: 'MADHOUSE' },
      { label: '地区', value: '日本' },
    ]);
  });

  it('builds game views with platform primary, landscape media and vendor meta', () => {
    const view = buildGameView({
      kind: 'game',
      title: '塞尔达传说：旷野之息',
      cover: 'assets/game.png',
      platform: 'Nintendo Switch',
      originalTitle: 'The Legend of Zelda: Breath of the Wild',
      developer: '任天堂企划制作本部',
      publisher: '任天堂',
      year: '2017',
      genre: '动作冒险',
    });

    expect(view.kind).toBe('game');
    expect(view.badge).toBeUndefined();
    expect(view.subtitle).toBe('The Legend of Zelda: Breath of the Wild');
    expect(view.primary).toBe('Nintendo Switch');
    expect(view.primaryLabel).toBe('平台');
    expect(view.meta).toEqual([
      { label: '开发商', value: '任天堂企划制作本部' },
      { label: '发行商', value: '任天堂' },
      { label: '年份', value: '2017' },
      { label: '类型', value: '动作冒险' },
    ]);
    expect(view.mediaShape).toBe('landscape');
    expect(view.mediaLabel).toBe('封面');
  });

  it('omits platform primary when a game has no platform', () => {
    const view = buildGameView({
      kind: 'game',
      title: '独立游戏',
      cover: 'assets/game.png',
    });

    expect(view.primary).toBeUndefined();
    expect(view.primaryLabel).toBeUndefined();
    expect(view.meta).toEqual([]);
  });
});
