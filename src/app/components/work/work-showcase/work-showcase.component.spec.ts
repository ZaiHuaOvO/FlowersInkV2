import { ComponentFixture, TestBed } from '@angular/core/testing';
import { provideNoopAnimations } from '@angular/platform-browser/animations';
import { provideRouter } from '@angular/router';
import { NzImageService, type NzImagePreviewRef } from 'ng-zorro-antd/image';
import { provideNzIcons } from '../../../icons-provider';
import type { WorkShowcaseView } from '../../../shared/work/work.model';
import { WorkShowcaseComponent } from './work-showcase.component';

const gameView: WorkShowcaseView = {
  kind: 'game',
  title: '塞尔达传说：旷野之息',
  subtitle: 'The Legend of Zelda: Breath of the Wild',
  primary: 'Nintendo Switch',
  primaryLabel: '平台',
  meta: [
    { label: '开发商', value: '任天堂企划制作本部' },
    { label: '发行商', value: '任天堂' },
    { label: '年份', value: '2017' },
    { label: '类型', value: '动作冒险' },
  ],
  mediaUrl: '/uploads/compressed-cover.jpg',
  mediaShape: 'landscape',
  mediaLabel: '封面',
};

describe('WorkShowcaseComponent', () => {
  let fixture: ComponentFixture<WorkShowcaseComponent>;

  beforeEach(async () => {
    await TestBed.configureTestingModule({
      imports: [WorkShowcaseComponent],
      providers: [provideNoopAnimations(), provideRouter([]), provideNzIcons()],
    }).compileComponents();
    fixture = TestBed.createComponent(WorkShowcaseComponent);
  });

  function render(
    showcase: WorkShowcaseView | null,
    errorMessage: string | null = null,
  ): HTMLElement {
    fixture.componentRef.setInput('showcase', showcase);
    fixture.componentRef.setInput('errorMessage', errorMessage);
    fixture.detectChanges();
    return fixture.nativeElement as HTMLElement;
  }

  it('renders primary and secondary info and badge-free game layout without link buttons', () => {
    const host = render(gameView);

    expect(host.querySelector('.fi-work-showcase--game')).not.toBeNull();
    expect(host.querySelector('.fi-work-showcase--landscape')).not.toBeNull();
    expect(host.querySelector('.fi-work-showcase')?.getAttribute('role')).toBe(
      'group',
    );
    expect(
      host.querySelector('.fi-work-showcase')?.getAttribute('aria-label'),
    ).toBe('游戏《塞尔达传说：旷野之息》');
    expect(host.querySelector('.fi-work-title')?.textContent?.trim()).toBe(
      '塞尔达传说：旷野之息',
    );
    expect(host.querySelector('.fi-work-subtitle')?.textContent?.trim()).toBe(
      'The Legend of Zelda: Breath of the Wild',
    );
    expect(host.querySelector('.fi-work-primary-label')?.textContent?.trim()).toBe(
      '平台',
    );
    expect(host.querySelector('.fi-work-primary-value')?.textContent?.trim()).toBe(
      'Nintendo Switch',
    );

    const rows = Array.from(host.querySelectorAll('.fi-work-meta-row')).map(
      (row) => [
        row.querySelector('dt')?.textContent?.trim(),
        row.querySelector('dd')?.textContent?.trim(),
      ],
    );
    expect(rows).toEqual([
      ['开发商', '任天堂企划制作本部'],
      ['发行商', '任天堂'],
      ['年份', '2017'],
      ['类型', '动作冒险'],
    ]);

    expect(host.querySelector('a.fl-button')).toBeNull();
    expect(host.querySelector('.fi-work-actions')).toBeNull();

    // 卡片内部不能出现标题标签，避免被文章目录与标题锚点注入误抓
    expect(host.querySelectorAll('h1,h2,h3,h4,h5,h6').length).toBe(0);
  });

  it('derives webp display variant, sets lazy loading and exposes a preview button', () => {
    const host = render(gameView);
    const img = host.querySelector<HTMLImageElement>('img.fi-work-cover');
    const button = host.querySelector<HTMLButtonElement>(
      '.fi-work-cover-button',
    );

    expect(img).not.toBeNull();
    expect(img?.getAttribute('src')).toBe('/uploads/webp-cover.webp');
    expect(img?.getAttribute('alt')).toBe('《塞尔达传说：旷野之息》封面');
    expect(img?.getAttribute('loading')).toBe('lazy');
    expect(img?.getAttribute('decoding')).toBe('async');
    expect(img?.classList.contains('fl-img-fade')).toBeTrue();
    expect(button?.getAttribute('type')).toBe('button');
    expect(button?.getAttribute('aria-label')).toBe(
      '查看《塞尔达传说：旷野之息》封面大图',
    );
  });

  it('falls back to the original image on webp failure, then to a placeholder', () => {
    const host = render(gameView);
    const img = host.querySelector<HTMLImageElement>('img.fi-work-cover');
    expect(img?.getAttribute('src')).toBe('/uploads/webp-cover.webp');

    img?.dispatchEvent(new Event('error'));
    fixture.detectChanges();

    const fallbackImg = host.querySelector<HTMLImageElement>('img.fi-work-cover');
    expect(fallbackImg?.getAttribute('src')).toBe('/uploads/compressed-cover.jpg');

    fallbackImg?.dispatchEvent(new Event('error'));
    fixture.detectChanges();

    expect(host.querySelector('img.fi-work-cover')).toBeNull();
    const placeholder = host.querySelector('.fi-work-cover-placeholder');
    expect(placeholder?.getAttribute('role')).toBe('img');
    expect(placeholder?.getAttribute('aria-label')).toBe(
      '《塞尔达传说：旷野之息》封面（暂不可用）',
    );
    expect(placeholder?.querySelector('.fi-work-cover-initial')?.textContent?.trim()).toBe(
      '塞',
    );
    expect(placeholder?.querySelector('.fi-work-cover-fallback')?.textContent?.trim()).toBe(
      '封面暂不可用',
    );
  });

  it('opens the image preview with the webp zoom variant', () => {
    const previewSpy = spyOn(NzImageService.prototype, 'preview').and.returnValue({
      switchTo: () => undefined,
    } as unknown as NzImagePreviewRef);
    const host = render(gameView);

    host.querySelector<HTMLButtonElement>('.fi-work-cover-button')?.click();

    expect(previewSpy).toHaveBeenCalledTimes(1);
    const [images, options] = previewSpy.calls.mostRecent().args;
    expect(images).toEqual([
      {
        src: '/uploads/webp-cover-zoom.webp',
        alt: '《塞尔达传说：旷野之息》封面',
      },
    ]);
    expect(options?.nzNoAnimation).toBeTrue();
  });

  it('renders a placeholder for unsafe media URLs, uses the first title glyph and hides optional sections', () => {
    const host = render({
      kind: 'game',
      title: '🎮 示例游戏',
      meta: [],
      mediaUrl: 'javascript:alert(1)',
      mediaShape: 'portrait',
      mediaLabel: '封面',
    });

    expect(host.querySelector('img.fi-work-cover')).toBeNull();
    expect(host.querySelector('a.fl-button')).toBeNull();
    expect(host.querySelector('.fi-work-subtitle')).toBeNull();
    expect(host.querySelector('.fi-work-primary')).toBeNull();
    expect(host.querySelector('.fi-work-meta')).toBeNull();
    expect(
      host.querySelector('.fi-work-cover-placeholder')?.getAttribute('aria-label'),
    ).toBe('《🎮 示例游戏》封面（暂不可用）');
    expect(
      host.querySelector('.fi-work-cover-initial')?.textContent?.trim(),
    ).toBe('🎮');
  });

  it('renders the anime badge, portrait media shape and no platform row', () => {
    const host = render({
      kind: 'anime',
      badge: '动漫',
      title: '葬送的芙莉莲',
      meta: [{ label: '年份', value: '2023' }],
      mediaUrl: 'assets/anime.jpg',
      mediaShape: 'portrait',
      mediaLabel: '海报',
    });

    expect(host.querySelector('.fi-work-showcase--screen')).not.toBeNull();
    expect(host.querySelector('.fi-work-showcase--landscape')).toBeNull();
    expect(host.querySelector('.fi-work-badge')?.textContent?.trim()).toBe('动漫');
    expect(host.querySelector('.fi-work-primary')).toBeNull();
    expect(
      host.querySelector('.fi-work-cover-placeholder'),
    ).toBeNull();
    expect(
      host.querySelector<HTMLImageElement>('img.fi-work-cover')?.getAttribute('src'),
    ).toBe('assets/anime.jpg');
    expect(
      host.querySelector<HTMLImageElement>('img.fi-work-cover')?.getAttribute('alt'),
    ).toBe('《葬送的芙莉莲》海报');
  });

  it('renders an in-place error notice when errorMessage is set', () => {
    const host = render(null, '缺少必填字段 title（书名）。');

    const notice = host.querySelector('.fi-work-error');
    expect(notice?.getAttribute('role')).toBe('note');
    expect(
      notice?.querySelector('.fi-work-error-title')?.textContent?.trim(),
    ).toBe('作品展示内容有误');
    expect(
      notice?.querySelector('.fi-work-error-text')?.textContent?.trim(),
    ).toBe('缺少必填字段 title（书名）。');
    expect(host.querySelector('.fi-work-showcase')).toBeNull();
  });

  it('renders nothing when neither showcase nor error is provided', () => {
    const host = render(null, null);

    expect(host.querySelector('.fi-work-showcase')).toBeNull();
    expect(host.querySelector('.fi-work-error')).toBeNull();
  });
});
